package za.co.crosswithswag.api.application.mail;

import java.util.Map;
import org.springframework.boot.actuate.info.Info;
import org.springframework.boot.actuate.info.InfoContributor;
import org.springframework.stereotype.Component;

@Component
public class OrderMailInfoContributor implements InfoContributor {

	private final ResendMailSettings settings;

	public OrderMailInfoContributor(ResendMailSettings settings) {
		this.settings = settings;
	}

	@Override
	public void contribute(Info.Builder builder) {
		builder.withDetail("orderMail", Map.of("resendConfigured", settings.configured()));
	}
}
