package za.co.crosswithswag.api.infrastructure.mail;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import za.co.crosswithswag.api.application.mail.MailPort;

public class ResendMailPort implements MailPort {

	private static final Logger log = LoggerFactory.getLogger(ResendMailPort.class);
	static final Duration DEFAULT_RETRY_BACKOFF = ResendMailTimeouts.RETRY_BACKOFF;

	private final RestClient client;
	private final String from;
	private final Duration retryBackoff;
	private final Sleeper sleeper;

	public ResendMailPort(RestClient.Builder builder, String apiKey, String from) {
		this(
				builder.baseUrl("https://api.resend.com")
						.defaultHeader("Authorization", "Bearer " + apiKey)
						.build(),
				from);
	}

	public ResendMailPort(RestClient client, String from) {
		this(client, from, DEFAULT_RETRY_BACKOFF, Thread::sleep);
	}

	ResendMailPort(RestClient client, String from, Duration retryBackoff, Sleeper sleeper) {
		this.client = client;
		this.from = from;
		this.retryBackoff = retryBackoff == null ? Duration.ZERO : retryBackoff;
		this.sleeper = sleeper;
	}

	@Override
	public void send(MailMessage message) {
		try {
			post(message);
		} catch (RuntimeException ex) {
			if (!isTransient(ex)) {
				throw ex;
			}
			log.warn("Resend send hit a transient failure; retrying once");
			sleepBackoff();
			post(message);
		}
	}

	private void post(MailMessage message) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("from", from);
		body.put("to", List.of(message.to()));
		body.put("subject", message.subject());
		body.put("text", message.body());
		if (message.attachmentCsv() != null && !message.attachmentCsv().isBlank()) {
			List<Map<String, String>> attachments = new ArrayList<>();
			attachments.add(Map.of(
					"filename", "order.csv",
					"content", Base64.getEncoder()
							.encodeToString(message.attachmentCsv().getBytes(StandardCharsets.UTF_8))));
			body.put("attachments", attachments);
		}
		client.post()
				.uri("/emails")
				.contentType(MediaType.APPLICATION_JSON)
				.body(body)
				.retrieve()
				.toBodilessEntity();
	}

	private void sleepBackoff() {
		if (retryBackoff.isZero() || retryBackoff.isNegative()) {
			return;
		}
		try {
			sleeper.sleep(retryBackoff.toMillis());
		} catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new IllegalStateException("Interrupted during Resend retry backoff", ex);
		}
	}

	static boolean isTransient(Throwable ex) {
		if (ex instanceof ResourceAccessException) {
			return true;
		}
		if (ex instanceof RestClientResponseException response) {
			return response.getStatusCode().is5xxServerError();
		}
		return false;
	}

	@FunctionalInterface
	interface Sleeper {
		void sleep(long millis) throws InterruptedException;
	}
}
