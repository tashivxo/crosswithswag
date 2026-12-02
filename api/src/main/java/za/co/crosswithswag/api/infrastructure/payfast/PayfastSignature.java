package za.co.crosswithswag.api.infrastructure.payfast;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Map;

public class PayfastSignature {

	public String forCheckout(Map<String, String> orderedFields, String passphrase) {
		String paramString = buildCheckoutParamString(orderedFields);
		return signParamString(paramString, passphrase, true);
	}

	public String forItn(Map<String, String> fieldsInReceiveOrder, String passphrase) {
		String paramString = buildItnParamString(fieldsInReceiveOrder);
		return signParamString(paramString, passphrase, false);
	}

	public boolean verifyItn(Map<String, String> fieldsInReceiveOrder, String signature, String passphrase) {
		if (signature == null || signature.isBlank()) {
			return false;
		}
		Map<String, String> withoutSig = new java.util.LinkedHashMap<>();
		for (var entry : fieldsInReceiveOrder.entrySet()) {
			if ("signature".equalsIgnoreCase(entry.getKey())) {
				break;
			}
			withoutSig.put(entry.getKey(), entry.getValue());
		}
		return forItn(withoutSig, passphrase).equalsIgnoreCase(signature.trim());
	}

	/**
	 * @deprecated use {@link #forCheckout(Map, String)} or {@link #forItn(Map, String)}
	 */
	@Deprecated
	public String sign(Map<String, String> fields, String passphrase) {
		return forItn(fields, passphrase);
	}

	/**
	 * @deprecated use {@link #verifyItn(Map, String, String)}
	 */
	@Deprecated
	public boolean verify(Map<String, String> fields, String signature, String passphrase) {
		return verifyItn(fields, signature, passphrase);
	}

	private static String buildCheckoutParamString(Map<String, String> orderedFields) {
		StringBuilder sb = new StringBuilder();
		for (var entry : orderedFields.entrySet()) {
			if ("signature".equalsIgnoreCase(entry.getKey())) {
				continue;
			}
			String value = entry.getValue();
			if (value == null || value.isBlank()) {
				continue;
			}
			if (!sb.isEmpty()) {
				sb.append('&');
			}
			sb.append(entry.getKey()).append('=').append(phpUrlEncode(value.trim()));
		}
		return sb.toString();
	}

	private static String buildItnParamString(Map<String, String> fieldsInReceiveOrder) {
		StringBuilder sb = new StringBuilder();
		for (var entry : fieldsInReceiveOrder.entrySet()) {
			if ("signature".equalsIgnoreCase(entry.getKey())) {
				break;
			}
			if (!sb.isEmpty()) {
				sb.append('&');
			}
			String value = entry.getValue() == null ? "" : entry.getValue();
			sb.append(entry.getKey()).append('=').append(phpUrlEncode(value));
		}
		return sb.toString();
	}

	private static String signParamString(String paramString, String passphrase, boolean trimPassphrase) {
		String signing = paramString;
		if (passphrase != null && !passphrase.isBlank()) {
			String pass = trimPassphrase ? passphrase.trim() : passphrase;
			if (signing.isEmpty()) {
				signing = "passphrase=" + phpUrlEncode(pass);
			} else {
				signing = signing + "&passphrase=" + phpUrlEncode(pass);
			}
		}
		return md5Hex(signing);
	}

	static String phpUrlEncode(String value) {
		StringBuilder encoded = new StringBuilder();
		byte[] utf8 = value.getBytes(StandardCharsets.UTF_8);
		for (byte b : utf8) {
			int c = b & 0xFF;
			if ((c >= '0' && c <= '9')
					|| (c >= 'A' && c <= 'Z')
					|| (c >= 'a' && c <= 'z')
					|| c == '-'
					|| c == '_'
					|| c == '.') {
				encoded.append((char) c);
			} else if (c == ' ') {
				encoded.append('+');
			} else {
				encoded.append('%');
				encoded.append(hexDigit(c >> 4));
				encoded.append(hexDigit(c & 0xF));
			}
		}
		return encoded.toString();
	}

	private static char hexDigit(int nibble) {
		return (char) (nibble < 10 ? '0' + nibble : 'A' + (nibble - 10));
	}

	private static String md5Hex(String input) {
		try {
			MessageDigest digest = MessageDigest.getInstance("MD5");
			byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
			StringBuilder hex = new StringBuilder();
			for (byte b : hash) {
				hex.append(String.format("%02x", b));
			}
			return hex.toString();
		} catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
	}
}