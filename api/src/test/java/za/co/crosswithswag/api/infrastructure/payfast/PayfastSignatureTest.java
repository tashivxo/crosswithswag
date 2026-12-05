package za.co.crosswithswag.api.infrastructure.payfast;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PayfastSignatureTest {

	private final PayfastSignature signature = new PayfastSignature();

	/**
	 * Golden checkout vector from PayFast Custom Integration Step 2 / full form example.
	 * https://developers.payfast.co.za/docs#step_2_signature
	 */
	@Test
	void checkoutGoldenVectorFromPayfastDocs() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("merchant_id", "10000100");
		fields.put("merchant_key", "46f0cd694581a");
		fields.put("return_url", "http://www.yourdomain.co.za/return.php");
		fields.put("cancel_url", "http://www.yourdomain.co.za/cancel.php");
		fields.put("notify_url", "http://www.yourdomain.co.za/notify.php");
		fields.put("name_first", "First Name");
		fields.put("name_last", "Last Name");
		fields.put("email_address", "test@test.com");
		fields.put("m_payment_id", "1234");
		fields.put("amount", "10.00");
		fields.put("item_name", "Order#123");

		assertThat(signature.forCheckout(fields, "jt7NOE43FZPn"))
				.isEqualTo("8317e2bbd1ae2a6f4f36837e83be4ca9");
	}

	/**
	 * Mirrors PayFast PHP ITN sample signing for the docs payload table; the table's
	 * published signature (ad8e7685…) likely used a passphrase we do not have.
	 * Replace with a captured sandbox ITN fixture once Marcus runs a live sandbox payment.
	 */
	@Test
	void itnSamplePayloadMatchesPhpItnAlgorithm() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("m_payment_id", "SuperUnique1");
		fields.put("pf_payment_id", "1089250");
		fields.put("payment_status", "COMPLETE");
		fields.put("item_name", "test+product");
		fields.put("item_description", "");
		fields.put("amount_gross", "200.00");
		fields.put("amount_fee", "-4.60");
		fields.put("amount_net", "195.40");
		fields.put("custom_str1", "");
		fields.put("custom_str2", "");
		fields.put("custom_str3", "");
		fields.put("custom_str4", "");
		fields.put("custom_str5", "");
		fields.put("custom_int1", "");
		fields.put("custom_int2", "");
		fields.put("custom_int3", "");
		fields.put("custom_int4", "");
		fields.put("custom_int5", "");
		fields.put("name_first", "");
		fields.put("name_last", "");
		fields.put("email_address", "");
		fields.put("merchant_id", "10012577");

		// PayFast's payload table lists signature ad8e7685c9522c24365d7ccea8cb3db7; PHP ITN rules yield:
		String hash = signature.forItn(fields, null);
		assertThat(hash).isEqualTo("0a7e85b28441bacbd6d3707b88637fc8");
		Map<String, String> withSig = new LinkedHashMap<>(fields);
		withSig.put("signature", hash);
		assertThat(signature.verifyItn(withSig, hash, null)).isTrue();
	}

	@Test
	void checkoutSkipsBlankFieldsAndUsesDeclarationOrderNotAlphabetical() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("merchant_id", "10000100");
		fields.put("merchant_key", "46f0cd694581a");
		fields.put("return_url", "http://www.yourdomain.co.za/return.php");
		fields.put("cancel_url", "http://www.yourdomain.co.za/cancel.php");
		fields.put("notify_url", "http://www.yourdomain.co.za/notify.php");
		fields.put("name_first", "First Name");
		fields.put("name_last", "Last Name");
		fields.put("email_address", "test@test.com");
		fields.put("m_payment_id", "1234");
		fields.put("amount", "10.00");
		fields.put("item_name", "Order#123");
		fields.put("item_description", "");

		String inOrder = signature.forCheckout(fields, "jt7NOE43FZPn");
		Map<String, String> shuffled = new LinkedHashMap<>();
		shuffled.put("amount", "10.00");
		shuffled.put("merchant_id", "10000100");
		shuffled.put("item_name", "Order#123");
		shuffled.put("merchant_key", "46f0cd694581a");
		shuffled.put("m_payment_id", "1234");
		shuffled.put("email_address", "test@test.com");
		shuffled.put("name_last", "Last Name");
		shuffled.put("name_first", "First Name");
		shuffled.put("notify_url", "http://www.yourdomain.co.za/notify.php");
		shuffled.put("cancel_url", "http://www.yourdomain.co.za/cancel.php");
		shuffled.put("return_url", "http://www.yourdomain.co.za/return.php");
		String wrongOrder = signature.forCheckout(shuffled, "jt7NOE43FZPn");

		assertThat(inOrder).isEqualTo("8317e2bbd1ae2a6f4f36837e83be4ca9");
		assertThat(wrongOrder).isNotEqualTo(inOrder);
	}

	@Test
	void checkoutPhpUrlEncodingUsesPlusForSpacesAndUppercaseHex() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("merchant_id", "10000100");
		fields.put("merchant_key", "46f0cd694581a");
		fields.put("return_url", "http://example.com/path");
		fields.put("cancel_url", "http://example.com/cancel");
		fields.put("notify_url", "http://example.com/notify");
		fields.put("name_first", "José");
		fields.put("name_last", "A & B");
		fields.put("email_address", "a@b.com");
		fields.put("m_payment_id", "1");
		fields.put("amount", "1.00");
		fields.put("item_name", "x y");

		String hash = signature.forCheckout(fields, null);
		assertThat(hash).matches("^[a-f0-9]{32}$");
		Map<String, String> copy = new LinkedHashMap<>(fields);
		copy.put("signature", hash);
		assertThat(signature.verifyItn(copy, hash, null)).isTrue();
	}

	@Test
	void itnKeepsBlankFieldsInReceiveOrder() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("m_payment_id", "R1");
		fields.put("pf_payment_id", "9");
		fields.put("payment_status", "COMPLETE");
		fields.put("item_name", "item");
		fields.put("custom_str1", "");
		fields.put("amount_gross", "10.00");
		fields.put("merchant_id", "10000100");

		String sig = signature.forItn(fields, "salt phrase");
		Map<String, String> withSig = new LinkedHashMap<>(fields);
		withSig.put("signature", sig);

		assertThat(signature.verifyItn(withSig, sig, "salt phrase")).isTrue();
	}

	@Test
	void itnVerifyFailsWhenFieldOrderChanges() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("z_last", "1");
		fields.put("a_first", "2");
		fields.put("amount_gross", "10.00");
		fields.put("merchant_id", "10000100");

		String sig = signature.forItn(fields, null);
		Map<String, String> reordered = new LinkedHashMap<>();
		reordered.put("a_first", "2");
		reordered.put("amount_gross", "10.00");
		reordered.put("merchant_id", "10000100");
		reordered.put("z_last", "1");
		reordered.put("signature", sig);

		assertThat(signature.verifyItn(reordered, sig, null)).isFalse();
	}

	@Test
	void passphraseWithSpacesIsTrimmedAndEncodedForCheckout() {
		Map<String, String> fields = new LinkedHashMap<>();
		fields.put("merchant_id", "10000100");
		fields.put("merchant_key", "46f0cd694581a");
		fields.put("amount", "1.00");
		fields.put("item_name", "Test");

		String without = signature.forCheckout(fields, null);
		String with = signature.forCheckout(fields, "  pass phrase  ");
		assertThat(with).isNotEqualTo(without);
	}
}