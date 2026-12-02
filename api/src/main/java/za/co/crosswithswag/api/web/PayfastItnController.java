package za.co.crosswithswag.api.web;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastOrderedFormParser;

@RestController
@RequestMapping("/v1/payfast")
public class PayfastItnController {

	private final PayfastItnService itnService;

	public PayfastItnController(PayfastItnService itnService) {
		this.itnService = itnService;
	}

	@PostMapping(value = "/itn", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
	public ResponseEntity<Void> itn(HttpServletRequest request) throws IOException {
		byte[] bodyBytes = request.getInputStream().readAllBytes();
		String raw = new String(bodyBytes, StandardCharsets.UTF_8);
		Map<String, String> params = PayfastOrderedFormParser.parse(raw);
		PaymentProvider.ItnVerdict verdict = itnService.handle(params);
		if (verdict == PaymentProvider.ItnVerdict.RETRY) {
			return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
		}
		return ResponseEntity.ok().build();
	}
}