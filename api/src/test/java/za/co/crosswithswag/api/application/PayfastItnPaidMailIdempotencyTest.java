package za.co.crosswithswag.api.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionOperations;
import za.co.crosswithswag.api.application.mail.MailPort;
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
import za.co.crosswithswag.api.infrastructure.mail.ResendMailPort;
import za.co.crosswithswag.api.infrastructure.mail.ResendMailPortTestSupport;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

class PayfastItnPaidMailIdempotencyTest {

	private static final String PASSPHRASE = "testphrase";

	@Test
	void replayAfterPaidDoesNotResendBuyerOrOrdersMail() {
		InMemoryOrderRepository repository = new InMemoryOrderRepository();
		RecordingMailPort mail = new RecordingMailPort();
		PayfastItnService itnService = service(repository, mail);
		PayfastSignature signature = new PayfastSignature();

		Order order = saveCreatedOrder(repository, "SWAG-IDEMR");
		Map<String, String> params = signedItn(signature, order.ref());

		assertThat(itnService.handle(params)).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(mail.sent()).hasSize(2);
		assertThat(mail.sent())
				.extracting(MailPort.MailMessage::to)
				.containsExactly("buyer@example.com", "orders@crosswithswag.co.za");

		assertThat(itnService.handle(params)).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(mail.sent()).hasSize(2);
		assertThat(repository.findByRef(order.ref()).orElseThrow().mailAttemptedAt()).isNotNull();
	}

	@Test
	void replayAfterPaidDoesNotResendEvenWhenFirstSendUsedARetry() {
		InMemoryOrderRepository repository = new InMemoryOrderRepository();
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.BAD_GATEWAY);
		factory.thenStatus(HttpStatus.OK);
		factory.thenStatus(HttpStatus.BAD_GATEWAY);
		factory.thenStatus(HttpStatus.OK);
		ResendMailPort mail = ResendMailPortTestSupport.port(factory);
		PayfastItnService itnService = service(repository, mail);
		PayfastSignature signature = new PayfastSignature();
		Map<String, String> params = signedItn(signature, saveCreatedOrder(repository, "SWAG-IDEMT").ref());

		assertThat(itnService.handle(params)).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(factory.requests()).isEqualTo(4);

		assertThat(itnService.handle(params)).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(factory.requests()).isEqualTo(4);
	}

	@Test
	void concurrentDuplicateItnSendsExactlyOneBuyerAndOneOrdersMail() throws Exception {
		InMemoryOrderRepository repository = new InMemoryOrderRepository();
		RecordingMailPort mail = new RecordingMailPort();
		Object gate = new Object();
		TransactionOperations serialized = new TransactionOperations() {
			@Override
			public <T> T execute(TransactionCallback<T> action) {
				synchronized (gate) {
					return action.doInTransaction(null);
				}
			}
		};
		PayfastSignature signature = new PayfastSignature();
		var provider = new PayfastPaymentProvider(properties(), signature, repository, (url, form) -> "VALID");
		var itnService = new PayfastItnService(
				repository, provider, new PaidOrderMailer(mail, "orders@crosswithswag.co.za"), serialized);

		Order order = saveCreatedOrder(repository, "SWAG-IDEMC");
		Map<String, String> params = signedItn(signature, order.ref());
		CountDownLatch ready = new CountDownLatch(2);
		CountDownLatch start = new CountDownLatch(1);
		ExecutorService pool = Executors.newFixedThreadPool(2);
		List<Future<?>> tasks = new ArrayList<>();
		try {
			for (int i = 0; i < 2; i++) {
				tasks.add(pool.submit(() -> {
					ready.countDown();
					try {
						start.await(5, TimeUnit.SECONDS);
						itnService.handle(params);
					} catch (InterruptedException ex) {
						Thread.currentThread().interrupt();
						throw new RuntimeException(ex);
					}
				}));
			}
			assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
			start.countDown();
			pool.shutdown();
			assertThat(pool.awaitTermination(30, TimeUnit.SECONDS)).isTrue();
			for (Future<?> task : tasks) {
				task.get();
			}
		} finally {
			pool.shutdownNow();
		}

		assertThat(mail.sent()).hasSize(2);
		assertThat(mail.sent())
				.extracting(MailPort.MailMessage::to)
				.containsExactly("buyer@example.com", "orders@crosswithswag.co.za");
		assertThat(repository.findByRef(order.ref()).orElseThrow().status()).isEqualTo(OrderStatus.PAID);
		assertThat(repository.findByRef(order.ref()).orElseThrow().mailAttemptedAt()).isNotNull();
	}

	private static PayfastItnService service(InMemoryOrderRepository repository, MailPort mail) {
		PayfastSignature signature = new PayfastSignature();
		var provider = new PayfastPaymentProvider(properties(), signature, repository, (url, form) -> "VALID");
		return new PayfastItnService(
				repository, provider, new PaidOrderMailer(mail, "orders@crosswithswag.co.za"));
	}

	private static PayfastProperties properties() {
		return new PayfastProperties(
				"10000100",
				"merchant-key",
				PASSPHRASE,
				true,
				"http://localhost:3000/order/confirmed",
				"http://localhost:3000/checkout",
				"http://localhost:8080/v1/payfast/itn");
	}

	private static Order saveCreatedOrder(InMemoryOrderRepository repository, String ref) {
		Instant now = Instant.now();
		Order order = new Order(
				UUID.randomUUID(),
				ref,
				OrderStatus.CREATED,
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
		return repository.save(order);
	}

	private static Map<String, String> signedItn(PayfastSignature signature, String ref) {
		Map<String, String> params = new LinkedHashMap<>();
		params.put("m_payment_id", ref);
		params.put("pf_payment_id", "pf-idem");
		params.put("payment_status", "COMPLETE");
		params.put("item_name", "SWAG order");
		params.put("amount_gross", "410.00");
		params.put("merchant_id", "10000100");
		params.put("signature", signature.forItn(params, PASSPHRASE));
		return params;
	}
}
