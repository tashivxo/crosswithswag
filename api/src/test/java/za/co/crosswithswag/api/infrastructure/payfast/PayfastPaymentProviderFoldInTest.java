package za.co.crosswithswag.api.infrastructure.payfast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import za.co.crosswithswag.api.application.order.InMemoryOrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastItnBadRequestException;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;

class PayfastPaymentProviderFoldInTest {

	private static final String PASSPHRASE = "phrase";

	@Test
	void amount410004DoesNotMatchOrderTotal() {
		InMemoryOrderRepository repository = repositoryWith(order(41_000));
		var provider = new PayfastPaymentProvider(sandboxProps(), new PayfastSignature(), repository, (url, form) -> "VALID");
		Map<String, String> params = signedItn("SWAG-1", "410.004");

		assertThat(provider.verifyItn(params)).isEqualTo(PaymentProvider.ItnVerdict.IGNORED);
	}

	@Test
	void garbageAmountGrossIsBadRequest() {
		InMemoryOrderRepository repository = repositoryWith(order(41_000));
		var provider = new PayfastPaymentProvider(sandboxProps(), new PayfastSignature(), repository, (url, form) -> "VALID");
		Map<String, String> params = signedItn("SWAG-1", "not-a-number");

		assertThatThrownBy(() -> provider.verifyItn(params)).isInstanceOf(PayfastItnBadRequestException.class);
	}

	@Test
	void wrongMerchantIdFailsWithoutValidateCall() {
		InMemoryOrderRepository repository = repositoryWith(order(41_000));
		var provider = new PayfastPaymentProvider(sandboxProps(), new PayfastSignature(), repository, (url, form) -> {
			throw new AssertionError("validate must not run");
		});
		Map<String, String> params = signedItn("SWAG-1", "410.00");
		params.put("merchant_id", "99999999");

		assertThat(provider.verifyItn(params)).isEqualTo(PaymentProvider.ItnVerdict.FAILED);
	}

	@Test
	void validateInvalidVerdictIsDistinctFromSignatureFailure() {
		InMemoryOrderRepository repository = repositoryWith(order(41_000));
		var provider = new PayfastPaymentProvider(
				sandboxProps(), new PayfastSignature(), repository, (url, form) -> "INVALID");

		assertThat(provider.verifyItn(signedItn("SWAG-1", "410.00")))
				.isEqualTo(PaymentProvider.ItnVerdict.INVALID);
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

	private static InMemoryOrderRepository repositoryWith(Order order) {
		InMemoryOrderRepository repository = new InMemoryOrderRepository();
		repository.save(order);
		return repository;
	}

	private static Order order(int totalCents) {
		Instant now = Instant.now();
		return new Order(
				UUID.randomUUID(),
				"SWAG-1",
				OrderStatus.CREATED,
				"buyer@example.com",
				"Buyer",
				"082",
				ShipMethod.PAXI_COLLECT,
				"P1",
				null,
				null,
				null,
				totalCents - 6_000,
				6_000,
				totalCents,
				"ZAR",
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				now,
				now);
	}

	private static Map<String, String> signedItn(String ref, String amountGross) {
		Map<String, String> params = new LinkedHashMap<>();
		params.put("m_payment_id", ref);
		params.put("pf_payment_id", "999");
		params.put("payment_status", "COMPLETE");
		params.put("item_name", "SWAG order");
		params.put("amount_gross", amountGross);
		params.put("merchant_id", "10000100");
		params.put("signature", new PayfastSignature().forItn(params, PASSPHRASE));
		return params;
	}
}