package za.co.crosswithswag.api.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastOrderedFormParser;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

@WebMvcTest(controllers = PayfastItnSignatureProbeController.class)
@Import(PayfastSignature.class)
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

	@Test
	void plusInItnBodyDecodesToSpacesForSignatureValidation() throws Exception {
		Map<String, String> decoded = new java.util.LinkedHashMap<>();
		decoded.put("m_payment_id", "SWAG-PLUS1");
		decoded.put("pf_payment_id", "71");
		decoded.put("payment_status", "COMPLETE");
		decoded.put("item_name", "SWAG order SWAG-PLUS1");
		decoded.put("amount_gross", "10.00");
		decoded.put("merchant_id", "10000100");
		String sig = payfastSignature.forItn(decoded, PASSPHRASE);

		String raw = "m_payment_id=SWAG-PLUS1"
				+ "&pf_payment_id=71"
				+ "&payment_status=COMPLETE"
				+ "&item_name=SWAG+order+SWAG-PLUS1"
				+ "&amount_gross=10.00"
				+ "&merchant_id=10000100"
				+ "&signature="
				+ sig;

		mockMvc.perform(post("/v1/payfast/itn/signature-probe")
						.contentType(MediaType.APPLICATION_FORM_URLENCODED)
						.content(raw))
				.andExpect(status().isOk())
				.andExpect(result -> assertThat(result.getResponse().getContentAsString()).isEqualTo("valid"));
	}

	@Test
	void percent2BDecodesToLiteralPlusInItemName() throws Exception {
		Map<String, String> decoded = new java.util.LinkedHashMap<>();
		decoded.put("m_payment_id", "SWAG-LIT1");
		decoded.put("pf_payment_id", "72");
		decoded.put("payment_status", "COMPLETE");
		decoded.put("item_name", "SWAG+order");
		decoded.put("amount_gross", "10.00");
		decoded.put("merchant_id", "10000100");
		String sig = payfastSignature.forItn(decoded, PASSPHRASE);

		String raw = "m_payment_id=SWAG-LIT1"
				+ "&pf_payment_id=72"
				+ "&payment_status=COMPLETE"
				+ "&item_name=SWAG%2Border"
				+ "&amount_gross=10.00"
				+ "&merchant_id=10000100"
				+ "&signature="
				+ sig;

		mockMvc.perform(post("/v1/payfast/itn/signature-probe")
						.contentType(MediaType.APPLICATION_FORM_URLENCODED)
						.content(raw))
				.andExpect(status().isOk())
				.andExpect(result -> assertThat(result.getResponse().getContentAsString()).isEqualTo("valid"));
	}
}