package za.co.crosswithswag.api.infrastructure.payfast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import za.co.crosswithswag.api.application.order.InMemoryOrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;

class PayfastPaymentProviderTest {

	private static final String PASSPHRASE = "phrase";

	/** PayFast custom integration checkout signing order (non-empty fields only). */
	private static final List<String> PAYFAST_CHECKOUT_FIELD_ORDER =
			List.of(
					"merchant_id",
					"merchant_key",
					"return_url",
					"cancel_url",
					"notify_url",
					"name_first",
					"name_last",
					"email_address",
					"cell_number",
					"m_payment_id",
					"amount",
					"item_name",
					"item_description",
					"custom_int1",
					"custom_int2",
					"custom_int3",
					"custom_int4",
					"custom_int5",
					"custom_str1",
					"custom_str2",
					"custom_str3",
					"custom_str4",
					"custom_str5",
					"email_confirmation",
					"confirmation_address",
					"payment_method");

	@Test
	void returnUrlCarriesOrderRef() {
		assertThat(PayfastPaymentProvider.withRef("http://localhost:3000/order/confirmed", "SWAG-ABC123"))
				.isEqualTo("http://localhost:3000/order/confirmed?ref=SWAG-ABC123");
	}

	@Test
	void formatAmountConvertsCentsToDecimalString() {
		assertThat(PayfastPaymentProvider.formatAmount(35_000)).isEqualTo("350.00");
	}

	@Test
	void liveCheckoutUsesLiveProcessUrl() {
		var result = new PayfastPaymentProvider(liveProps(), new PayfastSignature()).createCheckout(order());
		assertThat(result.redirectUrl()).isEqualTo("https://www.payfast.co.za/eng/process");
	}

	@Test
	void checkoutFieldsIncludeSignedReturnUrl() {
		var props = sandboxProps();
		var result = new PayfastPaymentProvider(props, new PayfastSignature()).createCheckout(order());
		assertThat(result.redirectUrl()).isEqualTo("https://sandbox.payfast.co.za/eng/process");
		assertThat(result.vendorFields().get("return_url"))
				.isEqualTo("http://localhost:3000/order/confirmed?ref=SWAG-ABC123");
		assertThat(result.vendorFields().get("signature")).isNotBlank();
	}

	@Test
	void checkoutSignatureMatchesPayfastDocumentedFieldOrder() {
		var props = sandboxProps();
		var signature = new PayfastSignature();
		var result = new PayfastPaymentProvider(props, signature).createCheckout(order());

		String expected =
				signature.forCheckout(fieldsInPayfastCheckoutOrder(result.vendorFields()), props.passphrase());
		assertThat(result.vendorFields().get("signature")).isEqualTo(expected);
	}

	@Test
	void checkoutVendorFieldsFollowPayfastDocumentedOrder() {
		var result = new PayfastPaymentProvider(sandboxProps(), new PayfastSignature()).createCheckout(order());
		List<String> payloadKeys = result.vendorFields().entrySet().stream()
				.filter(e -> !"signature".equalsIgnoreCase(e.getKey()))
				.map(Map.Entry::getKey)
				.toList();
		assertThat(orderWithinPayfastCheckoutFieldOrder(payloadKeys)).isTrue();
		assertThat(result.vendorFields().keySet())
				.containsExactly(
						"merchant_id",
						"merchant_key",
						"return_url",
						"cancel_url",
						"notify_url",
						"name_first",
						"name_last",
						"email_address",
						"cell_number",
						"m_payment_id",
						"amount",
						"item_name",
						"signature");
		assertThat(result.vendorFields().get("cell_number")).isEqualTo("0821234567");
	}

	@ParameterizedTest
	@MethodSource("saCellNumbersNormalisedToTenDigits")
	void checkoutNormalisesSaCellNumberForPayfast(String rawPhone, String expectedCell) {
		var props = sandboxProps();
		var result = new PayfastPaymentProvider(props, new PayfastSignature())
				.createCheckout(orderWithPhone(rawPhone));

		assertThat(result.vendorFields().get("cell_number")).isEqualTo(expectedCell);
	}

	static Stream<Arguments> saCellNumbersNormalisedToTenDigits() {
		return Stream.of(
				Arguments.of("082 123 4567", "0821234567"),
				Arguments.of("+27 82 123 4567", "0821234567"),
				Arguments.of("+27821234567", "0821234567"),
				Arguments.of("27821234567", "0821234567"),
				Arguments.of("082-123-4567", "0821234567"));
	}

	@ParameterizedTest
	@NullAndEmptySource
	@ValueSource(strings = {"082", "08212345678", "1821234567", "1234567890", "call me", "(082) 123"})
	void checkoutOmitsInvalidCellNumberFromFieldsAndSignature(String invalidPhone) {
		var props = sandboxProps();
		var signature = new PayfastSignature();
		var order = invalidPhone == null ? orderWithPhone(null) : orderWithPhone(invalidPhone);
		var result = new PayfastPaymentProvider(props, signature).createCheckout(order);

		assertThat(result.vendorFields()).doesNotContainKey("cell_number");
		String expected = signature.forCheckout(fieldsInPayfastCheckoutOrder(result.vendorFields()), props.passphrase());
		assertThat(result.vendorFields().get("signature")).isEqualTo(expected);
	}

	@Test
	void checkoutOmitsNameLastWhenNotPresent() {
		var props = sandboxProps();
		var signature = new PayfastSignature();
		var result = new PayfastPaymentProvider(props, signature)
				.createCheckout(orderWithName("Marcus", "082 123 4567"));

		assertThat(result.vendorFields()).doesNotContainKey("name_last");
		String expected = signature.forCheckout(fieldsInPayfastCheckoutOrder(result.vendorFields()), props.passphrase());
		assertThat(result.vendorFields().get("signature")).isEqualTo(expected);
	}

	@ParameterizedTest
	@NullAndEmptySource
	void checkoutSignatureOmitsPassphraseWhenNotConfigured(String passphrase) {
		var props = new PayfastProperties(
				"10000100",
				"merchant-key",
				passphrase,
				true,
				"http://localhost:3000/order/confirmed",
				"http://localhost:3000/checkout",
				"http://localhost:8080/v1/payfast/itn");
		var signature = new PayfastSignature();
		var result = new PayfastPaymentProvider(props, signature).createCheckout(order());

		String expected =
				signature.forCheckout(fieldsInPayfastCheckoutOrder(result.vendorFields()), passphrase);
		assertThat(result.vendorFields().get("signature")).isEqualTo(expected);
		assertThat(signature.forCheckout(fieldsInPayfastCheckoutOrder(result.vendorFields()), PASSPHRASE))
				.isNotEqualTo(result.vendorFields().get("signature"));
	}

	@Test
	void checkoutSignatureMatchesDocumentedOrderWithNormalisedCellNumber() {
		var props = sandboxProps();
		var signature = new PayfastSignature();
		var result = new PayfastPaymentProvider(props, signature)
				.createCheckout(orderWithPhone("+27 82 123 4567"));

		assertThat(result.vendorFields().get("cell_number")).isEqualTo("0821234567");
		String expected =
				signature.forCheckout(fieldsInPayfastCheckoutOrder(result.vendorFields()), props.passphrase());
		assertThat(result.vendorFields().get("signature")).isEqualTo(expected);
	}

	@Test
	void rejectsMissingMerchant() {
		var props = new PayfastProperties(
				"", "key", "phrase", true, "http://x", "http://x", "http://x");
		assertThatThrownBy(() -> new PayfastPaymentProvider(props, new PayfastSignature()).createCheckout(order()))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("PayFast");
	}

	@Test
	void sandboxValidateUrlIsNotLive() {
		assertThat(sandboxProps().validateUrl()).isEqualTo("https://sandbox.payfast.co.za/eng/query/validate");
		assertThat(sandboxProps().validateUrl()).doesNotContain("www.payfast.co.za");
	}

	@Test
	void liveValidateUrlUsesPayfastHost() {
		assertThat(liveProps().validateUrl()).isEqualTo("https://www.payfast.co.za/eng/query/validate");
		assertThat(liveProps().validateUrl()).doesNotContain("sandbox.payfast.co.za");
	}

	@Test
	void validReplyAllowsPaid() {
		InMemoryOrderRepository repository = repositoryWith(order());
		CapturingValidateClient client = new CapturingValidateClient(" VALID ");
		var provider = new PayfastPaymentProvider(sandboxProps(), new PayfastSignature(), repository, client);

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(client.url).isEqualTo("https://sandbox.payfast.co.za/eng/query/validate");
		assertThat(client.form.keySet()).noneMatch(key -> "signature".equalsIgnoreCase(key));
	}

	@Test
	void invalidReplyIsInvalid() {
		InMemoryOrderRepository repository = repositoryWith(order());
		var provider = new PayfastPaymentProvider(
				sandboxProps(), new PayfastSignature(), repository, (url, form) -> " INVALID ");

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.INVALID);
	}

	@Test
	void blankValidateReplyIsRetry() {
		InMemoryOrderRepository repository = repositoryWith(order());
		var provider = new PayfastPaymentProvider(
				sandboxProps(), new PayfastSignature(), repository, (url, form) -> "  ");

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.RETRY);
	}

	@Test
	void htmlValidateReplyIsRetry() {
		InMemoryOrderRepository repository = repositoryWith(order());
		var provider = new PayfastPaymentProvider(
				sandboxProps(),
				new PayfastSignature(),
				repository,
				(url, form) -> "<html><body>error</body></html>");

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.RETRY);
	}

	@Test
	void nullValidateReplyIsRetry() {
		InMemoryOrderRepository repository = repositoryWith(order());
		var provider = new PayfastPaymentProvider(
				sandboxProps(), new PayfastSignature(), repository, (url, form) -> null);

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.RETRY);
	}

	@Test
	void validateTimeoutIsRetry() {
		InMemoryOrderRepository repository = repositoryWith(order());
		PayfastPaymentProvider.ValidateClient timeout = (url, form) -> {
			throw new ResourceAccessException("Read timed out");
		};
		var provider = new PayfastPaymentProvider(sandboxProps(), new PayfastSignature(), repository, timeout);

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.RETRY);
	}

	@Test
	void liveProviderPostsToLiveValidateUrl() {
		Order liveOrder = order();
		InMemoryOrderRepository repository = repositoryWith(liveOrder);
		CapturingValidateClient client = new CapturingValidateClient("VALID");
		var provider = new PayfastPaymentProvider(liveProps(), new PayfastSignature(), repository, client);

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(client.url).isEqualTo("https://www.payfast.co.za/eng/query/validate");
	}

	@Test
	void doesNotValidateWhenSignatureFails() {
		InMemoryOrderRepository repository = repositoryWith(order());
		AtomicBoolean called = new AtomicBoolean(false);
		var provider = new PayfastPaymentProvider(
				sandboxProps(),
				new PayfastSignature(),
				repository,
				(url, form) -> {
					called.set(true);
					return "VALID";
				});
		Map<String, String> params = itnParams("SWAG-ABC123", "350.00");
		params.put("signature", "00000000000000000000000000000000");

		assertThat(provider.verifyItn(params)).isEqualTo(PaymentProvider.ItnVerdict.FAILED);
		assertThat(called).isFalse();
	}

	@Test
	void withoutSignatureOmitsSignatureKeysAndKeepsOrder() {
		Map<String, String> params = new LinkedHashMap<>();
		params.put("m_payment_id", "SWAG-ABC123");
		params.put("signature", "abc");
		params.put("pf_payment_id", "999");
		params.put("Signature", "ABC");
		params.put("payment_status", "COMPLETE");
		params.put("amount_gross", "350.00");

		assertThat(PayfastPaymentProvider.withoutSignature(params).keySet())
				.containsExactly("m_payment_id", "pf_payment_id", "payment_status", "amount_gross");
	}

	@Test
	void restClientPostsFormToSandboxValidateUrl() {
		InMemoryOrderRepository repository = repositoryWith(order());
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo("https://sandbox.payfast.co.za/eng/query/validate"))
				.andExpect(method(POST))
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_FORM_URLENCODED))
				.andExpect(content().string(allOf(
						containsString("m_payment_id"),
						containsString("pf_payment_id"),
						containsString("payment_status"),
						containsString("amount_gross"),
						not(containsString("signature=")))))
				.andRespond(withSuccess("VALID", MediaType.TEXT_PLAIN));
		var provider = new PayfastPaymentProvider(
				sandboxProps(), new PayfastSignature(), repository, builder.build());

		assertThat(provider.verifyItn(signedItn("SWAG-ABC123", "350.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.PAID);
		server.verify();
	}

	private static InMemoryOrderRepository repositoryWith(Order order) {
		InMemoryOrderRepository repository = new InMemoryOrderRepository();
		repository.save(order);
		return repository;
	}

	private static Map<String, String> signedItn(String ref, String amountGross) {
		Map<String, String> params = itnParams(ref, amountGross);
		params.put("signature", new PayfastSignature().forItn(params, PASSPHRASE));
		return params;
	}

	private static Map<String, String> itnParams(String ref, String amountGross) {
		Map<String, String> params = new LinkedHashMap<>();
		params.put("m_payment_id", ref);
		params.put("pf_payment_id", "999");
		params.put("payment_status", "COMPLETE");
		params.put("item_name", "SWAG order");
		params.put("amount_gross", amountGross);
		params.put("merchant_id", "10000100");
		return params;
	}

	private static PayfastProperties sandboxProps() {
		return new PayfastProperties(
				"10000100",
				"merchant-key",
				PASSPHRASE,
				true,
				"http://localhost:3000/order/confirmed",
				"http://localhost:3000/checkout",
				"http://localhost:8080/v1/payfast/itn");
	}

	private static PayfastProperties liveProps() {
		return new PayfastProperties(
				"10000100",
				"merchant-key",
				PASSPHRASE,
				false,
				"http://localhost:3000/order/confirmed",
				"http://localhost:3000/checkout",
				"http://localhost:8080/v1/payfast/itn");
	}

	private static Map<String, String> fieldsInPayfastCheckoutOrder(Map<String, String> vendorFields) {
		Map<String, String> ordered = new LinkedHashMap<>();
		for (String key : PAYFAST_CHECKOUT_FIELD_ORDER) {
			if (!vendorFields.containsKey(key)) {
				continue;
			}
			String value = vendorFields.get(key);
			if (value == null || value.isBlank()) {
				continue;
			}
			ordered.put(key, value);
		}
		return ordered;
	}

	private static boolean orderWithinPayfastCheckoutFieldOrder(List<String> keys) {
		int lastIndex = -1;
		for (String key : keys) {
			int index = PAYFAST_CHECKOUT_FIELD_ORDER.indexOf(key);
			if (index < 0) {
				return false;
			}
			if (index <= lastIndex) {
				return false;
			}
			lastIndex = index;
		}
		return true;
	}

	private static Order order() {
		return orderWithName("Buyer Name", "082 123 4567");
	}

	private static Order orderWithPhone(String phone) {
		return orderWithName("Buyer Name", phone);
	}

	private static Order orderWithName(String name, String phone) {
		Instant now = Instant.now();
		return new Order(
				UUID.randomUUID(),
				"SWAG-ABC123",
				OrderStatus.CREATED,
				"buyer@example.com",
				name,
				phone,
				ShipMethod.PRIVATE_SHIP,
				null,
				null,
				null,
				"12 Kloof St",
				35_000,
				0,
				35_000,
				"ZAR",
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				now,
				now);
	}

	private static final class CapturingValidateClient implements PayfastPaymentProvider.ValidateClient {
		private final String reply;
		private String url;
		private Map<String, String> form;

		private CapturingValidateClient(String reply) {
			this.reply = reply;
		}

		@Override
		public String post(String validateUrl, Map<String, String> form) {
			this.url = validateUrl;
			this.form = form;
			return reply;
		}
	}
}
