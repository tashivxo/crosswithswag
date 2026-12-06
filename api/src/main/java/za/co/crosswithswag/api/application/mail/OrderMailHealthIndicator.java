package za.co.crosswithswag.api.application.mail;

import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

@Component
public class OrderMailHealthIndicator implements HealthIndicator {

	private final ResendMailSettings settings;

	public OrderMailHealthIndicator(ResendMailSettings settings) {
		this.settings = settings;
	}

	@Override
	public Health health() {
		return Health.up().withDetail("resendConfigured", settings.configured()).build();
	}
}
