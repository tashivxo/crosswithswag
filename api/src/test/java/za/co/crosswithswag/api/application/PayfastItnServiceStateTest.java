package za.co.crosswithswag.api.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import za.co.crosswithswag.api.application.mail.PaidOrderMailer;
import za.co.crosswithswag.api.application.mail.RecordingMailPort;
import za.co.crosswithswag.api.application.order.InMemoryOrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

class PayfastItnServiceStateTest {

	private static final String PASSPHRASE = "testphrase";

	private InMemoryOrderRepository repository;
	private PayfastSignature signature;
	private RecordingMailPort mail;

	@BeforeEach
	void setUp() {
		repository = new InMemoryOrderRepository();
		signature = new PayfastSignature();
		mail = new RecordingMailPort();
	}

	@Test
	void repeatItnWhenPaidDoesNotSendMailAgain() {
		Order order = saveOrder("SWAG-PAID2", OrderStatus.PAID, "pf-old");
		assertThat(service().handle(signedItn(order.ref(), "410.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(repository.findByRef(order.ref()).orElseThrow().status()).isEqualTo(OrderStatus.PAID);
		assertThat(mail.sent()).isEmpty();
	}

	@Test
	void lateItnForInProductionLeavesStatusAndSkipsMail() {
		Order order = saveOrder("SWAG-PROD1", OrderStatus.IN_PRODUCTION, null);
		assertThat(service().handle(signedItn(order.ref(), "410.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(repository.findByRef(order.ref()).orElseThrow().status()).isEqualTo(OrderStatus.IN_PRODUCTION);
		assertThat(mail.sent()).isEmpty();
	}

	@Test
	void lateItnForDispatchedLeavesStatusAndSkipsMail() {
		Order order = saveOrder("SWAG-DISP1", OrderStatus.DISPATCHED, null);
		assertThat(service().handle(signedItn(order.ref(), "410.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(repository.findByRef(order.ref()).orElseThrow().status()).isEqualTo(OrderStatus.DISPATCHED);
		assertThat(mail.sent()).isEmpty();
	}

	@Test
	void validItnAfterFailedPaymentMarksPaidAndSendsMail() {
		Order order = saveOrder("SWAG-FAIL1", OrderStatus.FAILED, null);
		assertThat(service().handle(signedItn(order.ref(), "410.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(repository.findByRef(order.ref()).orElseThrow().status()).isEqualTo(OrderStatus.PAID);
		assertThat(mail.sent()).hasSize(2);
	}

	@Test
	void lateItnForCancelledLeavesStatusAndSkipsMail() {
		Order order = saveOrder("SWAG-CAN1", OrderStatus.CANCELLED, null);
		assertThat(service().handle(signedItn(order.ref(), "410.00"))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(repository.findByRef(order.ref()).orElseThrow().status()).isEqualTo(OrderStatus.CANCELLED);
		assertThat(mail.sent()).isEmpty();
	}

	private PayfastItnService service() {
		var props = new PayfastProperties(
				"10000100",
				"merchant-key",
				PASSPHRASE,
				true,
				"http://localhost:3000/order/confirmed",
				"http://localhost:3000/checkout",
				"http://localhost:8080/v1/payfast/itn");
		var provider = new PayfastPaymentProvider(props, signature, repository, (url, form) -> "VALID");
		return new PayfastItnService(repository, provider, new PaidOrderMailer(mail, "orders@crosswithswag.co.za"));
	}

	private Order saveOrder(String ref, OrderStatus status, String pfPaymentId) {
		Instant now = Instant.now();
		Order order = new Order(
				UUID.randomUUID(),
				ref,
				status,
				"buyer@example.com",
				"Buyer",
				"082",
				ShipMethod.PAXI_COLLECT,
				"P1",
				null,
				null,
				null,
				35_000,
				6_000,
				41_000,
				"ZAR",
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				now,
				now);
		if (status == OrderStatus.PAID && pfPaymentId != null) {
			order.markPaid(pfPaymentId, "{}", now);
		}
		return repository.save(order);
	}

	private Map<String, String> signedItn(String ref, String amountGross) {
		Map<String, String> params = new java.util.LinkedHashMap<>();
		params.put("m_payment_id", ref);
		params.put("pf_payment_id", "999");
		params.put("payment_status", "COMPLETE");
		params.put("item_name", "SWAG order");
		params.put("amount_gross", amountGross);
		params.put("merchant_id", "10000100");
		params.put("signature", signature.forItn(params, PASSPHRASE));
		return params;
	}
}