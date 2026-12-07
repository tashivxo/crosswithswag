package za.co.crosswithswag.api.infrastructure.mail;

import java.io.IOException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.ClientHttpRequest;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.web.client.RestClient;

public final class ResendMailPortTestSupport {

	private ResendMailPortTestSupport() {}

	public static ResendMailPort port(ScriptedFactory factory) {
		RestClient client = RestClient.builder()
				.requestFactory(factory)
				.baseUrl("https://api.resend.com")
				.defaultHeader("Authorization", "Bearer re_test_secret_key")
				.build();
		return new ResendMailPort(client, "SWAG <orders@crosswithswag.co.za>", Duration.ZERO, millis -> {});
	}

	public static final class ScriptedFactory implements ClientHttpRequestFactory {

		private final List<ResponseStep> steps = new ArrayList<>();
		private final AtomicInteger requests = new AtomicInteger();
		private final List<byte[]> requestBodies = new ArrayList<>();

		public void thenStatus(HttpStatus status) {
			steps.add(() -> new MockClientHttpResponse(new byte[0], status));
		}

		public void thenTimeout() {
			steps.add(() -> {
				throw new SocketTimeoutException("Read timed out");
			});
		}

		public int requests() {
			return requests.get();
		}

		public List<String> requestBodiesUtf8() {
			return requestBodies.stream()
					.map(bytes -> new String(bytes, StandardCharsets.UTF_8))
					.toList();
		}

		@Override
		public ClientHttpRequest createRequest(URI uri, HttpMethod httpMethod) {
			int index = requests.getAndIncrement();
			return new MockClientHttpRequest(httpMethod, uri) {
				@Override
				protected ClientHttpResponse executeInternal() throws IOException {
					byte[] body = getBodyAsBytes();
					requestBodies.add(body == null ? new byte[0] : body.clone());
					return steps.get(index).execute();
				}
			};
		}

		@FunctionalInterface
		private interface ResponseStep {
			ClientHttpResponse execute() throws IOException;
		}
	}
}