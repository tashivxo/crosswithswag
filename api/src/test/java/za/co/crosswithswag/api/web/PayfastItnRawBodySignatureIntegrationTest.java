package za.co.crosswithswag.api.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

@WebMvcTest(controllers = PayfastItnController.class)
@Import({PayfastSignature.class, PayfastItnSignatureProbeController.class})
class PayfastItnRawBodySignatureIntegrationTest {

	private static final String PASSPHRASE = "itn-test-pass";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private PayfastSignature payfastSignature;

	@Test
	void rawItnBodyInNonAlphabeticalOrderWithBlankFieldPassesSignatureValidation() throws Exception {
		String raw = "pf_payment_id=42"
				+ "&custom_str1="
				+ "&m_payment_id=SWAG-RAW1"
				+ "&payment_status=COMPLETE"
				+ "&amount_gross=10.00"
				+ "&merchant_id=10000100";
		String sig = payfastSignature.forItn(PayfastOrderedFormParser.parse(raw), PASSPHRASE);
		String body = raw + "&signature=" + sig;

		mockMvc.perform(post("/v1/payfast/itn/signature-probe")
						.contentType(MediaType.APPLICATION_FORM_URLENCODED)
						.content(body))
				.andExpect(status().isOk())
				.andExpect(result -> assertThat(result.getResponse().getContentAsString()).isEqualTo("valid"));

		MvcResult reorder = mockMvc.perform(post("/v1/payfast/itn/signature-probe")
						.contentType(MediaType.APPLICATION_FORM_URLENCODED)
						.content("amount_gross=10.00&custom_str1=&m_payment_id=SWAG-RAW1"
								+ "&merchant_id=10000100&payment_status=COMPLETE&pf_payment_id=42"
								+ "&signature=" + sig))
				.andExpect(status().isOk())
				.andReturn();

		assertThat(reorder.getResponse().getContentAsString()).isEqualTo("invalid");
	}
}