package za.co.crosswithswag.api.infrastructure.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import za.co.crosswithswag.api.application.mail.MailPort;

class ResendMailPortTest {

	private static final MailPort.MailMessage MESSAGE =
			new MailPort.MailMessage("buyer@example.com", "SWAG order SWAG-UKAKFK", "SECRET_BODY_TEXT", "csv-secret");

	private static final ObjectMapper JSON = new ObjectMapper();

	@Test
	void retriesOnceOn5xxThenSucceeds() {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.INTERNAL_SERVER_ERROR);
		factory.thenStatus(HttpStatus.OK);

		ResendMailPortTestSupport.port(factory).send(MESSAGE);

		assertThat(factory.requests()).isEqualTo(2);
	}

	@Test
	void retriesOnceOnTimeoutThenSucceeds() {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenTimeout();
		factory.thenStatus(HttpStatus.OK);

		ResendMailPortTestSupport.port(factory).send(MESSAGE);

		assertThat(factory.requests()).isEqualTo(2);
	}

	@Test
	void doesNotRetryOn4xx() {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.BAD_REQUEST);

		assertThatThrownBy(() -> ResendMailPortTestSupport.port(factory).send(MESSAGE))
				.isInstanceOf(HttpClientErrorException.class);
		assertThat(factory.requests()).isEqualTo(1);
	}

	@Test
	void exhausted5xxRetryThrows() {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.BAD_GATEWAY);
		factory.thenStatus(HttpStatus.BAD_GATEWAY);

		assertThatThrownBy(() -> ResendMailPortTestSupport.port(factory).send(MESSAGE))
				.isInstanceOf(HttpServerErrorException.class);
		assertThat(factory.requests()).isEqualTo(2);
	}

	@Test
	@ExtendWith(OutputCaptureExtension.class)
	void doesNotLogApiKeyOrMailBodyOnFailure(CapturedOutput output) {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.INTERNAL_SERVER_ERROR);
		factory.thenStatus(HttpStatus.INTERNAL_SERVER_ERROR);

		assertThatThrownBy(() -> ResendMailPortTestSupport.port(factory).send(MESSAGE))
				.isInstanceOf(RuntimeException.class);

		String logs = output.getAll();
		assertThat(logs).doesNotContain("SECRET_BODY_TEXT");
		assertThat(logs).doesNotContain("csv-secret");
		assertThat(logs).doesNotContain("re_test_secret_key");
		assertThat(logs).doesNotContain("Bearer");
	}

	@Test
	void postJsonIncludesHtmlWhenHtmlBodySet() throws Exception {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.OK);
		MailPort.MailMessage message = new MailPort.MailMessage(
				"buyer@example.com", "subject", "plain text", null, "<p>sand #D6D1C4</p>");

		ResendMailPortTestSupport.port(factory).send(message);

		assertThat(factory.requests()).isEqualTo(1);
		JsonNode json = JSON.readTree(factory.requestBodiesUtf8().getFirst());
		assertThat(json.has("html")).isTrue();
		assertThat(json.get("html").asText()).isEqualTo("<p>sand #D6D1C4</p>");
		assertThat(json.get("text").asText()).isEqualTo("plain text");
		assertThat(hasWordmarkContentId(json)).isFalse();
	}

	@Test
	void postJsonEmbedsWordmarkWhenEmbedWordmarkTrue() throws Exception {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.OK);
		MailPort.MailMessage message = new MailPort.MailMessage(
				"buyer@example.com",
				"subject",
				"plain text",
				null,
				"<img src=\"cid:swag-wordmark\" alt=\"swag.\" />",
				true);

		ResendMailPortTestSupport.port(factory).send(message);

		assertThat(factory.requests()).isEqualTo(1);
		JsonNode json = JSON.readTree(factory.requestBodiesUtf8().getFirst());
		assertThat(hasWordmarkContentId(json)).isTrue();
	}

	@Test
	void postJsonOmitsHtmlKeyWhenHtmlBodyNull() throws Exception {
		ResendMailPortTestSupport.ScriptedFactory factory = new ResendMailPortTestSupport.ScriptedFactory();
		factory.thenStatus(HttpStatus.OK);
		MailPort.MailMessage message =
				new MailPort.MailMessage("buyer@example.com", "subject", "plain text", null, null);

		ResendMailPortTestSupport.port(factory).send(message);

		JsonNode json = JSON.readTree(factory.requestBodiesUtf8().getFirst());
		assertThat(json.has("html")).isFalse();
		assertThat(json.get("text").asText()).isEqualTo("plain text");
	}

	private static boolean hasWordmarkContentId(JsonNode json) {
		if (!json.has("attachments")) {
			return false;
		}
		for (JsonNode attachment : json.get("attachments")) {
			if (attachment.has("content_id")
					&& "swag-wordmark".equals(attachment.get("content_id").asText())) {
				return true;
			}
		}
		return false;
	}
}