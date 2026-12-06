package za.co.crosswithswag.api.infrastructure.mail;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class ResendMailTimeoutBudgetTest {

	@Test
	void connectReadAndBackoffStayWithinTwelveSecondItnHold() throws Exception {
		Path timeouts = Path.of("src/main/java/za/co/crosswithswag/api/infrastructure/mail/ResendMailTimeouts.java");
		Path shop = Path.of("src/main/java/za/co/crosswithswag/api/config/ShopConfiguration.java");
		Path port = Path.of("src/main/java/za/co/crosswithswag/api/infrastructure/mail/ResendMailPort.java");

		assertThat(timeouts).exists();
		String timeoutSrc = Files.readString(timeouts);
		assertThat(timeoutSrc).contains("Duration.ofSeconds(3)");
		assertThat(timeoutSrc).contains("Duration.ofSeconds(4)");

		String shopSrc = Files.readString(shop);
		assertThat(shopSrc).contains("ResendMailTimeouts.CONNECT");
		assertThat(shopSrc).contains("ResendMailTimeouts.READ");
		assertThat(shopSrc).doesNotContain("resendRequestFactory.setReadTimeout(Duration.ofSeconds(8))");

		String portSrc = Files.readString(port);
		assertThat(portSrc).contains("ResendMailTimeouts.RETRY_BACKOFF");

		Duration connect = Duration.ofSeconds(3);
		Duration read = Duration.ofSeconds(4);
		Duration backoff = ResendMailPort.DEFAULT_RETRY_BACKOFF;
		assertThat(backoff).isLessThanOrEqualTo(Duration.ofMillis(250));
		Duration worstCaseItnHold = connect.plus(read).plus(backoff).plus(read);
		assertThat(worstCaseItnHold)
				.as("inline ITN mail: first attempt connect+read, one retry read, short backoff")
				.isLessThanOrEqualTo(Duration.ofSeconds(12));
	}
}
