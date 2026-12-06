package za.co.crosswithswag.api.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import za.co.crosswithswag.api.application.mail.MailPort;
import za.co.crosswithswag.api.application.mail.RecordingMailPort;
import za.co.crosswithswag.api.infrastructure.mail.ResendMailPort;

@ExtendWith(OutputCaptureExtension.class)
class OrderMailDisabledStartupTest {

	@Test
	void warnsWhenResendApiKeyEmpty(CapturedOutput output) {
		MailPort port = new ShopConfiguration().mailPort("", "orders@crosswithswag.co.za");

		assertThat(port).isInstanceOf(RecordingMailPort.class);
		assertThat(output.getAll()).contains("order mail disabled: RESEND_API_KEY empty");
	}

	@Test
	void warnsWhenResendApiKeyBlank(CapturedOutput output) {
		MailPort port = new ShopConfiguration().mailPort("   ", "orders@crosswithswag.co.za");

		assertThat(port).isInstanceOf(RecordingMailPort.class);
		assertThat(output.getAll()).contains("order mail disabled: RESEND_API_KEY empty");
	}

	@Test
	void doesNotWarnOrLeakKeyWhenResendConfigured(CapturedOutput output) {
		MailPort port = new ShopConfiguration().mailPort("re_test_secret_key", "orders@crosswithswag.co.za");

		assertThat(port).isInstanceOf(ResendMailPort.class);
		assertThat(output.getAll()).doesNotContain("order mail disabled: RESEND_API_KEY empty");
		assertThat(output.getAll()).doesNotContain("re_test_secret_key");
	}
}
