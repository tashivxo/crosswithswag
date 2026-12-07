package za.co.crosswithswag.api.web;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastOrderedFormParser;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

/**
 * Test-only endpoint exercising ITN signature validation from the raw request body.
 */
@RestController
@RequestMapping("/v1/payfast")
class PayfastItnSignatureProbeController {

	private final PayfastSignature signature;
	private final PayfastProperties properties;

	PayfastItnSignatureProbeController(PayfastSignature signature) {
		this.signature = signature;
		this.properties = new PayfastProperties(
				"10000100",
				"key",
				"itn-test-pass",
				true,
				"http://localhost/return",
				"http://localhost/cancel",
				"http://localhost/itn");
	}

	@PostMapping(value = "/itn/signature-probe", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
	ResponseEntity<String> probe(HttpServletRequest request) throws IOException {
		byte[] bytes = request.getInputStream().readAllBytes();
		String raw = new String(bytes, StandardCharsets.UTF_8);
		Map<String, String> fields = PayfastOrderedFormParser.parse(raw);
		String sig = fields.remove("signature");
		if (sig == null) {
			for (Map.Entry<String, String> entry : new LinkedHashMap<>(fields).entrySet()) {
				if ("signature".equalsIgnoreCase(entry.getKey())) {
					sig = entry.getValue();
					fields.remove(entry.getKey());
					break;
				}
			}
		}
		boolean valid = signature.verifyItn(fields, sig, properties.passphrase());
		return ResponseEntity.ok(valid ? "valid" : "invalid");
	}
}