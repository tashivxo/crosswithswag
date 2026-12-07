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

	@Test
	void csvIncludesLineAndGuest() {
		Order order = order();
		String csv = PaidOrderMailer.csv(order);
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
		assertThat(logs).doesNotContain("express-dispatch-black");
		assertThat(logs).doesNotContain(PaidOrderMailer.csv(order()));
	}

	private static Order order() {
		Instant now = Instant.now();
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
				now,
				now);
	}
}
