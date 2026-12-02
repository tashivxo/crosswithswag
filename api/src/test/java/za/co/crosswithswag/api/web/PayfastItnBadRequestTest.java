package za.co.crosswithswag.api.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import za.co.crosswithswag.api.application.payfast.PayfastItnBadRequestException;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;

@WebMvcTest(PayfastItnController.class)
@Import(GlobalExceptionHandler.class)
class PayfastItnBadRequestTest {

	@Autowired
	private MockMvc mockMvc;

	@MockBean
	private PayfastItnService itnService;

	@Test
	void badAmountGrossReturns400() throws Exception {
		when(itnService.handle(any())).thenThrow(new PayfastItnBadRequestException("amount_gross invalid"));

		mockMvc.perform(post("/v1/payfast/itn")
						.contentType(MediaType.APPLICATION_FORM_URLENCODED)
						.content("m_payment_id=SWAG-1&amount_gross=garbage&signature=abc"))
				.andExpect(status().isBadRequest());
	}
}