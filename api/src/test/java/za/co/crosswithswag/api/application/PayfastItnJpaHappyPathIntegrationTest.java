package za.co.crosswithswag.api.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import za.co.crosswithswag.api.application.mail.MailPort;
import za.co.crosswithswag.api.application.mail.RecordingMailPort;
import za.co.crosswithswag.api.application.order.OrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

@SpringBootTest(properties = {
	"spring.main.allow-bean-definition-overriding=true",
	"spring.datasource.url=jdbc:h2:mem:payfast-itn-happy;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
	"spring.datasource.driver-class-name=org.h2.Driver",
	"spring.datasource.username=sa",
	"spring.datasource.password=",
	"spring.flyway.enabled=false",
	"spring.jpa.hibernate.ddl-auto=create-drop",
	"app.catalog-path=src/test/resources/catalog.json",
	"app.payfast.merchant-id=10000100",
	"app.payfast.merchant-key=merchant-key",
	"app.payfast.passphrase=itn-jpa-pass",
	"app.payfast.sandbox=true",
	"app.payfast.return-url=http://localhost:3000/order/confirmed",
	"app.payfast.cancel-url=http://localhost:3000/checkout",
	"app.payfast.notify-url=http://localhost:8080/v1/payfast/itn",
	"app.mail.resend-api-key="
})
@AutoConfigureMockMvc
class PayfastItnJpaHappyPathIntegrationTest {

	private static final String PASSPHRASE = "itn-jpa-pass";

	@TestConfiguration
	static class StubValidatePayfast {

		@Bean
		@Primary
		PaymentProvider paymentProvider(
				PayfastProperties properties, PayfastSignature signature, OrderRepository orderRepository) {
			return new PayfastPaymentProvider(
					properties, signature, orderRepository, (url, form) -> "VALID");
		}
	}

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private OrderRepository orderRepository;

	@Autowired
	private MailPort mailPort;

	@Autowired
	private PayfastSignature payfastSignature;

	@Test
	void validSignedItnThroughMvcMarksOrderPaidAndSendsTwoEmails() throws Exception {
		String ref = "SWAG-JPA01";
		persistCreatedOrder(ref);

		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("m_payment_id", ref);
		fields.put("pf_payment_id", "pf-jpa-9001");
		fields.put("payment_status", "COMPLETE");
		fields.put("item_name", "SWAG-order");
		fields.put("amount_gross", "410.00");
		fields.put("merchant_id", "10000100");
		String signature = payfastSignature.forItn(fields, PASSPHRASE);

		String raw = "m_payment_id=" + ref
				+ "&pf_payment_id=pf-jpa-9001"
				+ "&payment_status=COMPLETE"
				+ "&item_name=SWAG-order"
				+ "&amount_gross=410.00"
				+ "&merchant_id=10000100"
				+ "&signature="
				+ signature;

		mockMvc.perform(post("/v1/payfast/itn")
						.contentType(MediaType.APPLICATION_FORM_URLENCODED)
						.content(raw))
				.andExpect(status().isOk());

		Order saved = orderRepository.findByRef(ref).orElseThrow();
		assertThat(saved.status()).isEqualTo(OrderStatus.PAID);
		assertThat(saved.payfastPaymentId()).isEqualTo("pf-jpa-9001");

		RecordingMailPort recording = (RecordingMailPort) mailPort;
		assertThat(recording.sent()).hasSize(2);
	}

	private void persistCreatedOrder(String ref) {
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
}