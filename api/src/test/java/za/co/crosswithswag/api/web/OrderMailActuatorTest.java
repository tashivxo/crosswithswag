package za.co.crosswithswag.api.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
		properties = {
			"spring.datasource.url=jdbc:h2:mem:order-mail-actuator;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
			"spring.datasource.driver-class-name=org.h2.Driver",
			"spring.datasource.username=sa",
			"spring.datasource.password=",
			"spring.flyway.enabled=false",
			"spring.jpa.hibernate.ddl-auto=create-drop",
			"app.catalog-path=src/test/resources/catalog.json",
			"app.mail.resend-api-key=",
			"management.endpoints.web.exposure.include=health,info",
			"management.endpoint.health.show-details=never",
			"management.endpoint.health.group.orderMail.include=orderMail",
			"management.endpoint.health.group.orderMail.show-details=always"
		})
@AutoConfigureMockMvc
class OrderMailActuatorTest {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void rootHealthStaysUpWithoutComponentDetails() throws Exception {
		mockMvc.perform(get("/actuator/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"))
				.andExpect(jsonPath("$.components").doesNotExist());
	}

	@Test
	void infoExposesResendConfiguredBooleanWithoutSecrets() throws Exception {
		mockMvc.perform(get("/actuator/info"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.orderMail.resendConfigured").value(false))
				.andExpect(content().string(not(containsString("RESEND"))))
				.andExpect(content().string(not(containsString("re_"))));
	}

	@Test
	void orderMailHealthGroupExposesNonSecretBoolean() throws Exception {
		mockMvc.perform(get("/actuator/health/orderMail"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"))
				.andExpect(jsonPath("$.components.orderMail.details.resendConfigured").value(false))
				.andExpect(content().string(not(containsString("RESEND"))));
	}
}
