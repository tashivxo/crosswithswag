package za.co.crosswithswag.api.infrastructure.payfast;

import java.io.UnsupportedEncodingException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Parses {@code application/x-www-form-urlencoded} bodies in field order (test helper; production twin in main).
 */
public final class PayfastOrderedFormParser {

	private PayfastOrderedFormParser() {}

	public static Map<String, String> parse(String rawBody) {
		Map<String, String> fields = new LinkedHashMap<>();
		if (rawBody == null || rawBody.isBlank()) {
			return fields;
		}
		for (String pair : rawBody.split("&", -1)) {
			int eq = pair.indexOf('=');
			if (eq < 0) {
				fields.put(urlDecode(pair), "");
			} else {
				fields.put(urlDecode(pair.substring(0, eq)), urlDecode(pair.substring(eq + 1)));
			}
		}
		return fields;
	}

	private static String urlDecode(String value) {
		try {
			return URLDecoder.decode(value, StandardCharsets.UTF_8.name());
		} catch (UnsupportedEncodingException ex) {
			throw new IllegalStateException(ex);
		}
	}
}