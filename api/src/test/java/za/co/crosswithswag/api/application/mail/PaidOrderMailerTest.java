package za.co.crosswithswag.api.application.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;

class PaidOrderMailerTest {

	private static final String PINNED_STAFF_BODY = """
			SWAG-MAIL1
			Buyer / buyer@example.com / 082
			PAXI_COLLECT
			PEP1 Sea Point Main Rd""";

	private static final String PINNED_STAFF_CSV =
			"ref,email,name,phone,ship_method,paxi_code,paxi_name,address,sku,size,qty,unit_price_cents,product,colourway\n"
					+ "SWAG-MAIL1,buyer@example.com,Buyer,082,PAXI_COLLECT,PEP1,Sea Point,PEP1 Sea Point Main Rd,express-dispatch-black,M,1,35000,PRODUCT EXPRESS,black\n";

	private static final String RECEIPT_CLOSER = """
			made to order — we will write again when it ships.
			questions or changes: support@crosswithswag.co.za""";

	@Test
	void csvIncludesLineAndGuest() {
		Order order = order();
		String csv = PaidOrderMailer.csv(order);
		assertThat(csv).isEqualTo(PINNED_STAFF_CSV);
		assertThat(csv).startsWith("ref,email,name,phone,ship_method,");
		assertThat(csv).contains("SWAG-MAIL1");
		assertThat(csv).contains("express-dispatch-black,M,1,35000");
	}

	@Test
	void sendsBuyerAndStaff() {
		RecordingMailPort port = new RecordingMailPort();
		new PaidOrderMailer(port, "orders@crosswithswag.co.za").sendPaidMails(order());
		assertThat(port.sent()).hasSize(2);
		assertThat(port.sent().get(0).to()).isEqualTo("buyer@example.com");
		assertThat(port.sent().get(1).to()).isEqualTo("orders@crosswithswag.co.za");
		assertThat(port.sent().get(1).attachmentCsv()).contains("SWAG-MAIL1");
	}

	@Test
	void buyerReceiptMailMatchesMarcusContractAndStaffCopyStaysPinned() {
		RecordingMailPort port = new RecordingMailPort();
		Order order = order();
		new PaidOrderMailer(port, "orders@crosswithswag.co.za").sendPaidMails(order);

		MailPort.MailMessage buyer = port.sent().get(0);
		MailPort.MailMessage staff = port.sent().get(1);

		assertThat(buyer.subject()).isEqualTo("swag. receipt — SWAG-MAIL1");
		assertThat(buyer.htmlBody()).isNotBlank();
		assertThat(buyer.attachmentCsv()).isNull();
		assertThat(buyer.body()).endsWith(RECEIPT_CLOSER);
		assertThat(buyer.body()).contains("paid 7 dec 2026, 20:55 sast");

		assertThat(staff.subject()).isEqualTo("paid SWAG-MAIL1");
		assertThat(staff.body()).isEqualTo(PINNED_STAFF_BODY);
		assertThat(PaidOrderMailer.csv(order)).isEqualTo(PINNED_STAFF_CSV);
		assertThat(staff.attachmentCsv()).isEqualTo(PINNED_STAFF_CSV);
		assertThat(staff.htmlBody()).isNull();

		assertThat(buyer.embedWordmark()).isTrue();
		assertThat(staff.embedWordmark()).isFalse();

		assertBuyerPayloadOmitsOperationalFields(buyer);
	}

	@Test
	void buyerFailureDoesNotSkipOrdersCopy() {
		List<String> attempted = new ArrayList<>();
		MailPort port = message -> {
			attempted.add(message.to());
			if ("buyer@example.com".equals(message.to())) {
				throw new RuntimeException("buyer send failed");
			}
		};

		assertThatCode(() -> new PaidOrderMailer(port, "orders@crosswithswag.co.za").sendPaidMails(order()))
				.doesNotThrowAnyException();
		assertThat(attempted).containsExactly("buyer@example.com", "orders@crosswithswag.co.za");
	}

	@Test
	void ordersFailureDoesNotPreventBuyerSend() {
		List<String> attempted = new ArrayList<>();
		MailPort port = message -> {
			attempted.add(message.to());
			if ("orders@crosswithswag.co.za".equals(message.to())) {
				throw new RuntimeException("orders send failed");
			}
		};

		assertThatCode(() -> new PaidOrderMailer(port, "orders@crosswithswag.co.za").sendPaidMails(order()))
				.doesNotThrowAnyException();
		assertThat(attempted).containsExactly("buyer@example.com", "orders@crosswithswag.co.za");
	}

	@Test
	void bothFailuresAreAttemptedIndependently() {
		AtomicInteger calls = new AtomicInteger();
		MailPort port = message -> {
			calls.incrementAndGet();
			throw new RuntimeException("resend unavailable");
		};

		assertThatCode(() -> new PaidOrderMailer(port, "orders@crosswithswag.co.za").sendPaidMails(order()))
				.doesNotThrowAnyException();
		assertThat(calls.get()).isEqualTo(2);
	}

	@Test
	@ExtendWith(OutputCaptureExtension.class)
	void finalFailureLogsOrderRefAndRecipientTypeNotBody(CapturedOutput output) {
		MailPort port = message -> {
			throw new RuntimeException("resend unavailable");
		};

		assertThatCode(() -> new PaidOrderMailer(port, "orders@crosswithswag.co.za").sendPaidMails(order()))
				.doesNotThrowAnyException();

		String logs = output.getAll();
		assertThat(logs).contains("ref=SWAG-MAIL1");
		assertThat(logs).contains("recipient=buyer");
		assertThat(logs).contains("recipient=orders");
		assertThat(logs).doesNotContain("we received payment");
		assertThat(logs).doesNotContain(RECEIPT_CLOSER);
		assertThat(logs).doesNotContain("questions or changes: support@crosswithswag.co.za");
		assertThat(logs).doesNotContain("PRODUCT EXPRESS");
		assertThat(logs).doesNotContain("#D6D1C4");
		assertThat(logs).doesNotContain("express-dispatch-black");
		assertThat(logs).doesNotContain(PINNED_STAFF_CSV);
	}

	private static void assertBuyerPayloadOmitsOperationalFields(MailPort.MailMessage buyer) {
		for (String payload : List.of(buyer.body(), buyer.htmlBody())) {
			assertThat(payload).doesNotContain("082");
			assertThat(payload).doesNotContain("buyer@example.com");
			assertThat(payload).doesNotContain("express-dispatch-black");
			assertThat(payload).doesNotContain("Buyer");
		}
	}

	private static Order order() {
		Instant paidAt = Instant.parse("2026-12-07T18:55:00Z");
		return new Order(
				UUID.randomUUID(),
				"SWAG-MAIL1",
				OrderStatus.PAID,
				"buyer@example.com",
				"Buyer",
				"082",
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				"ZAR",
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				paidAt.minusSeconds(120),
				paidAt);
	}
}