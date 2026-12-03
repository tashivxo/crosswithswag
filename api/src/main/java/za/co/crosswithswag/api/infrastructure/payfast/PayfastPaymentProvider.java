package za.co.crosswithswag.api.infrastructure.payfast;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import za.co.crosswithswag.api.application.checkout.CheckoutResult;
import za.co.crosswithswag.api.application.order.OrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastItnBadRequestException;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;

public class PayfastPaymentProvider implements PaymentProvider {

	private static final Logger log = LoggerFactory.getLogger(PayfastPaymentProvider.class);

	@FunctionalInterface
	public interface ValidateClient {
		String post(String validateUrl, Map<String, String> form);
	}

	private final PayfastProperties properties;
	private final PayfastSignature signature;
	private final OrderRepository orderRepository;
	private final ValidateClient validateClient;

	public PayfastPaymentProvider(PayfastProperties properties, PayfastSignature signature) {
		this(properties, signature, null, (ValidateClient) null);
	}

	public PayfastPaymentProvider(
			PayfastProperties properties, PayfastSignature signature, OrderRepository orderRepository) {
		this(properties, signature, orderRepository, (ValidateClient) null);
	}

	public PayfastPaymentProvider(
			PayfastProperties properties,
			PayfastSignature signature,
			OrderRepository orderRepository,
			RestClient restClient) {
		this(properties, signature, orderRepository, restClient == null ? null : validateVia(restClient));
	}

	public PayfastPaymentProvider(
			PayfastProperties properties,
			PayfastSignature signature,
			OrderRepository orderRepository,
			ValidateClient validateClient) {
		this.properties = properties;
		this.signature = signature;
		this.orderRepository = orderRepository;
		this.validateClient = validateClient;
	}

	@Override
	public CheckoutResult createCheckout(Order order) {
		if (properties.merchantId() == null || properties.merchantId().isBlank()
				|| properties.merchantKey() == null || properties.merchantKey().isBlank()) {
			throw new IllegalStateException("PayFast is not configured");
		}
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("merchant_id", properties.merchantId());
		fields.put("merchant_key", properties.merchantKey());
		fields.put("return_url", withRef(properties.returnUrl(), order.ref()));
		fields.put("cancel_url", properties.cancelUrl());
		fields.put("notify_url", properties.notifyUrl());
		fields.put("name_first", firstName(order.name()));
		putIfNotBlank(fields, "name_last", lastName(order.name()));
		fields.put("email_address", order.email());
		putIfNotBlank(fields, "cell_number", normalizeCellForPayfast(order.phone()));
		fields.put("m_payment_id", order.ref());
		fields.put("amount", formatAmount(order.totalCents()));
		fields.put("item_name", "SWAG order " + order.ref());
		String sig = signature.forCheckout(fields, properties.passphrase());
		fields.put("signature", sig);
		return new CheckoutResult(order.ref(), properties.processUrl(), new LinkedHashMap<>(fields));
	}

	@Override
	public ItnVerdict verifyItn(Map<String, String> params) {
		if (!signature.verifyItn(params, params.get("signature"), properties.passphrase())) {
			return ItnVerdict.FAILED;
		}
		String merchantId = params.get("merchant_id");
		if (merchantId == null
				|| properties.merchantId() == null
				|| !merchantId.trim().equals(properties.merchantId().trim())) {
			return ItnVerdict.FAILED;
		}
		String ref = params.get("m_payment_id");
		if (ref == null || orderRepository == null) {
			return ItnVerdict.IGNORED;
		}
		Optional<Order> order = orderRepository.findByRef(ref);
		if (order.isEmpty()) {
			return ItnVerdict.IGNORED;
		}
		String gross = params.get("amount_gross");
		if (gross == null || !amountsMatch(order.get().totalCents(), gross)) {
			return ItnVerdict.IGNORED;
		}
		String status = params.get("payment_status");
		if (!"COMPLETE".equalsIgnoreCase(status)) {
			return ItnVerdict.IGNORED;
		}
		return confirmWithPayfast(params, ref);
	}

	private ItnVerdict confirmWithPayfast(Map<String, String> params, String ref) {
		if (validateClient == null) {
			log.warn("PayFast ITN validate client missing for m_payment_id={}", ref);
			return ItnVerdict.RETRY;
		}
		String reply;
		try {
			reply = validateClient.post(properties.validateUrl(), withoutSignature(params));
		} catch (RestClientException ex) {
			log.warn("PayFast ITN validate call failed for m_payment_id={}", ref, ex);
			return ItnVerdict.RETRY;
		}
		String body = reply == null ? "" : reply.trim();
		if ("VALID".equalsIgnoreCase(body)) {
			return ItnVerdict.PAID;
		}
		if ("INVALID".equalsIgnoreCase(body)) {
			log.warn("PayFast ITN validate INVALID for m_payment_id={} reply={}", ref, replySnippet(reply));
			return ItnVerdict.INVALID;
		}
		log.warn("PayFast ITN validate unexpected for m_payment_id={} reply={}", ref, replySnippet(reply));
		return ItnVerdict.RETRY;
	}

	static Map<String, String> withoutSignature(Map<String, String> params) {
		Map<String, String> body = new LinkedHashMap<>();
		for (Map.Entry<String, String> entry : params.entrySet()) {
			if (entry.getKey() != null && "signature".equalsIgnoreCase(entry.getKey())) {
				continue;
			}
			body.put(entry.getKey(), entry.getValue());
		}
		return body;
	}

	static String replySnippet(String reply) {
		if (reply == null) {
			return "";
		}
		String compact = reply.trim().replaceAll("\\s+", " ");
		return compact.length() <= 48 ? compact : compact.substring(0, 48);
	}

	private static ValidateClient validateVia(RestClient restClient) {
		return (url, form) -> {
			MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
			form.forEach(body::add);
			return restClient.post()
					.uri(url)
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.body(body)
					.retrieve()
					.body(String.class);
		};
	}

	private static boolean amountsMatch(int totalCents, String amountGross) {
		final BigDecimal gross;
		try {
			gross = new BigDecimal(amountGross.trim());
		} catch (NumberFormatException ex) {
			throw new PayfastItnBadRequestException("amount_gross invalid");
		}
		BigDecimal expected =
				BigDecimal.valueOf(totalCents, 2).setScale(2, RoundingMode.UNNECESSARY);
		try {
			return gross.setScale(2, RoundingMode.UNNECESSARY).compareTo(expected) == 0;
		} catch (ArithmeticException ex) {
			return false;
		}
	}

	static String formatAmount(int totalCents) {
		return BigDecimal.valueOf(totalCents, 2).setScale(2, RoundingMode.HALF_UP).toPlainString();
	}

	static String withRef(String returnUrl, String ref) {
		if (returnUrl == null || returnUrl.isBlank()) {
			return returnUrl;
		}
		String separator = returnUrl.contains("?") ? "&" : "?";
		return returnUrl + separator + "ref=" + ref;
	}

	private static void putIfNotBlank(Map<String, String> fields, String key, String value) {
		if (value != null && !value.isBlank()) {
			fields.put(key, value.trim());
		}
	}

	/**
	 * PayFast expects a 10-digit South African mobile number ({@code 0XXXXXXXXX}).
	 * Order phone is stored as entered; this normalises only for checkout.
	 */
	static String normalizeCellForPayfast(String phone) {
		if (phone == null || phone.isBlank()) {
			return null;
		}
		StringBuilder digits = new StringBuilder();
		for (int i = 0; i < phone.length(); i++) {
			char c = phone.charAt(i);
			if (Character.isDigit(c)) {
				digits.append(c);
			}
		}
		if (digits.isEmpty()) {
			return null;
		}
		String normalized = digits.toString();
		if (normalized.length() == 11 && normalized.startsWith("27")) {
			normalized = "0" + normalized.substring(2);
		}
		if (normalized.length() == 10 && normalized.charAt(0) == '0') {
			return normalized;
		}
		return null;
	}

	private static String firstName(String name) {
		if (name == null || name.isBlank()) {
			return "Guest";
		}
		int space = name.indexOf(' ');
		return space > 0 ? name.substring(0, space) : name;
	}

	private static String lastName(String name) {
		if (name == null || name.isBlank()) {
			return null;
		}
		int space = name.indexOf(' ');
		if (space <= 0 || space >= name.length() - 1) {
			return null;
		}
		return name.substring(space + 1).trim();
	}
}
