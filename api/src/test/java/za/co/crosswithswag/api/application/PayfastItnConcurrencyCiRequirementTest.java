package za.co.crosswithswag.api.application;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.testcontainers.DockerClientFactory;

class PayfastItnConcurrencyCiRequirementTest {

	@Test
	void dockerAvailableWhenCiSoConcurrencyIntegrationRuns() {
		if (!isCi()) {
			return;
		}
		assertThat(DockerClientFactory.instance().isDockerAvailable())
				.as("PayfastItnConcurrencyIntegrationTest requires Docker on CI runners")
				.isTrue();
	}

	private static boolean isCi() {
		return "true".equalsIgnoreCase(System.getenv("CI"))
				|| "true".equalsIgnoreCase(System.getenv("GITHUB_ACTIONS"));
	}
}