package za.co.crosswithswag.api.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import za.co.crosswithswag.api.application.mail.MailPort;
import za.co.crosswithswag.api.application.mail.PaidOrderMailer;
import za.co.crosswithswag.api.application.mail.RecordingMailPort;
import za.co.crosswithswag.api.application.order.OrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

@SpringBootTest(properties = {
	"app.catalog-path=src/test/resources/catalog.json",
	"app.payfast.merchant-id=10000100",
	"app.payfast.merchant-key=merchant-key",
	"app.payfast.passphrase=concurrent-pass",
	"app.payfast.sandbox=true",
	"app.payfast.return-url=http://localhost:3000/order/confirmed",
	"app.payfast.cancel-url=http://localhost:3000/checkout",
	"app.payfast.notify-url=http://localhost:8080/v1/payfast/itn",
	"app.mail.resend-api-key="
})
@Testcontainers(disabledWithoutDocker = true)
class PayfastItnConcurrencyIntegrationTest {

	private static final String PASSPHRASE = "concurrent-pass";

	@Container
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16")
			.withDatabaseName("swag")
			.withUsername("swag")
			.withPassword("swag_local");

	@DynamicPropertySource
	static void datasource(DynamicPropertyRegistry registry) {
		registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
		registry.add("spring.datasource.username", POSTGRES::getUsername);
		registry.add("spring.datasource.password", POSTGRES::getPassword);
	}

	@Autowired
	private OrderRepository orderRepository;

	@Autowired
	private PlatformTransactionManager transactionManager;

	@Autowired
	private PayfastProperties payfastProperties;

	@Test
	void concurrentPaidItnsMarkOrderOnceAndSendOneMailPair() throws Exception {
		String ref = "SWAG-CONC1";
		saveCreatedOrder(ref);
		RecordingMailPort mail = new RecordingMailPort();
		PayfastSignature signature = new PayfastSignature();
		PayfastPaymentProvider provider = new PayfastPaymentProvider(
				payfastProperties, signature, orderRepository, (url, form) -> "VALID");
		PayfastItnService itnService = new PayfastItnService(
				orderRepository,
				provider,
				new PaidOrderMailer(mail, "orders@crosswithswag.co.za"),
				new TransactionTemplate(transactionManager));

		Map<String, String> params = signedItn(signature, ref, "410.00", "pf-concurrent-1");
		CountDownLatch ready = new CountDownLatch(2);
		CountDownLatch start = new CountDownLatch(1);
		AtomicInteger paidVerdicts = new AtomicInteger();
		ExecutorService pool = Executors.newFixedThreadPool(2);
		List<Future<?>> tasks = new ArrayList<>();
		try {
			for (int i = 0; i < 2; i++) {
				tasks.add(pool.submit(() -> {
					ready.countDown();
					try {
						start.await(5, TimeUnit.SECONDS);
						if (itnService.handle(params) == PaymentProvider.ItnVerdict.PAID) {
							paidVerdicts.incrementAndGet();
						}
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
		} catch (ExecutionException ex) {
			throw new AssertionError("concurrent ITN worker failed", ex.getCause());
		} finally {
			pool.shutdownNow();
		}

		await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
			Order order = orderRepository.findByRef(ref).orElseThrow();
			assertThat(order.status()).isEqualTo(OrderStatus.PAID);
			assertThat(order.payfastPaymentId()).isEqualTo("pf-concurrent-1");
		});
		assertThat(paidVerdicts.get()).isEqualTo(2);
		assertThat(mail.sent()).hasSize(2);
		assertThat(mail.sent())
				.extracting(MailPort.MailMessage::to)
				.containsExactly("buyer@example.com", "orders@crosswithswag.co.za");
		assertThat(orderRepository.findByRef(ref).orElseThrow().mailAttemptedAt()).isNotNull();
	}

	private void saveCreatedOrder(String ref) {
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
		orderRepository.save(order);
	}

	private static Map<String, String> signedItn(
			PayfastSignature signature, String ref, String amountGross, String pfPaymentId) {
		Map<String, String> params = new LinkedHashMap<>();
		params.put("m_payment_id", ref);
		params.put("pf_payment_id", pfPaymentId);
		params.put("payment_status", "COMPLETE");
		params.put("item_name", "SWAG order");
		params.put("amount_gross", amountGross);
		params.put("merchant_id", "10000100");
		params.put("signature", signature.forItn(params, PASSPHRASE));
		return params;
	}
}