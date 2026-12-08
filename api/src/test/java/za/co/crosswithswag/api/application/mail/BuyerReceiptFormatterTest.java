package za.co.crosswithswag.api.application.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;

class BuyerReceiptFormatterTest {

	private static final String CLOSER = """
			made to order — we will write again when it ships.
			questions or changes: support@crosswithswag.co.za""";

	private static final String PINNED_STAFF_BODY = """
			SWAG-MAIL1
			Buyer / buyer@example.com / 082
			PAXI_COLLECT
			PEP1 Sea Point Main Rd""";

	private static final String PINNED_STAFF_CSV =
			"ref,email,name,phone,ship_method,paxi_code,paxi_name,address,sku,size,qty,unit_price_cents,product,colourway\n"
					+ "SWAG-MAIL1,buyer@example.com,Buyer,082,PAXI_COLLECT,PEP1,Sea Point,PEP1 Sea Point Main Rd,express-dispatch-black,M,1,35000,PRODUCT EXPRESS,black\n";

	@Test
	void subjectIsMarcusReceiptEmDashWithOrderRef() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(BuyerReceiptFormatter.subject(order)).isEqualTo("swag. receipt — SWAG-MAIL1");
	}

	@Test
	void textAndHtmlIncludeRealOrderRefInBody() {
		Order order = order(
				"SWAG-LFFO09",
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("SWAG-LFFO09");
		assertThat(html).contains("SWAG-LFFO09");
	}

	@Test
	void textAndHtmlShowPaidInstantWithoutPaidPrefix() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("7 dec 2026, 20:55 sast");
		assertThat(html).contains("7 dec 2026, 20:55 sast");
		assertThat(text).doesNotContain("paid 7 dec 2026, 20:55 sast");
		assertThat(html).doesNotContain("paid 7 dec 2026, 20:55 sast");
		assertThat(text).doesNotContain("Buyer");
	}

	@Test
	void textAndHtmlPaidDateUsesJohannesburgCalendarDayAtMidnightBoundary() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-06T22:00:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("7 dec 2026, 00:00 sast");
		assertThat(html).contains("7 dec 2026, 00:00 sast");
	}

	@Test
	void textAndHtmlPosterLineWithColourwayUsesUppercaseNameAndDetailRow() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				70_000,
				6_000,
				76_000,
				List.of(new OrderLine("express-dispatch-black", "M", 2, 35_000, "Product Express", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("PRODUCT EXPRESS");
		assertThat(text).contains("black · size M · qty 2 · R350.00 each");
		assertThat(text).contains("R700.00");
		assertThat(html).contains("PRODUCT EXPRESS");
		assertThat(html).contains("black · size M · qty 2 · R350.00 each");
		assertThat(html).contains("R700.00");
	}

	@Test
	void textAndHtmlPosterLineOmitsColourwayWhenBlank() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "Product Express", "   ")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("PRODUCT EXPRESS");
		assertThat(text).contains("size M · qty 1 · R350.00 each");
		assertThat(text).doesNotContain("null");
		assertThat(text).doesNotContain("· size M");
		assertThat(html).contains("size M · qty 1 · R350.00 each");
	}

	@Test
	void textAndHtmlLineTotalIsAlwaysQtyTimesUnit() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				70_000,
				6_000,
				76_000,
				List.of(new OrderLine("express-dispatch-black", "M", 2, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(BuyerReceiptFormatter.text(order)).contains("R700.00");
		assertThat(BuyerReceiptFormatter.html(order)).contains("R700.00");
	}

	@Test
	void textAndHtmlUseStoredTotalsAndMarcusDeliveryTotalRows() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				10_000,
				6_000,
				16_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("R100.00");
		assertThat(text).contains("R60.00");
		assertThat(text).contains("R160.00");
		assertThat(text).contains("ZAR");
		assertThat(text).contains("R350.00");
		assertThat(text).contains("subtotal");
		assertThat(text).contains("delivery ·");
		assertThat(text).contains("TOTAL · ZAR");
		assertThat(html).contains("R100.00");
		assertThat(html).contains("delivery ·");
		assertThat(html).contains("TOTAL ·");
		assertThat(html).contains("ZAR");
	}

	@Test
	void htmlHeadingAndTotalAmountUseMockTypeScale() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				10_000,
				6_000,
				16_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(html).containsPattern(
				"<td[^>]*font-size:56px;[^>]*font-weight:700;[^>]*line-height:1;[^>]*>RECEIVED<span");
		assertThat(html).containsPattern("<td[^>]*font-size:32px;[^>]*font-weight:700;[^>]*>R160\\.00</td>");
		assertThat(html).containsPattern("<td[^>]*font-size:11px;[^>]*>TOTAL · ZAR</td>");
		assertThat(html).containsPattern("<td[^>]*font-size:15px;font-weight:400;[^>]*>R100\\.00</td>");
		assertThat(html).containsPattern("<td[^>]*font-size:15px;font-weight:400;[^>]*>R60\\.00</td>");
		assertThat(html).contains("width:108px");
		assertThat(html).contains("padding:48px 40px 56px");
		assertThat(html).contains("font-size:18px;font-weight:500;text-transform:uppercase");
		assertThat(html).contains("padding-bottom:40px;font-size:56px");
		assertThat(html).contains("padding-top:0;padding-bottom:48px");
	}

	@Test
	void textPaxiCollectAndEconomyShowSlaAndPaxiFields() {
		Order economy = order(
				ShipMethod.PAXI_ECONOMY,
				"PEP2",
				"Cape Town",
				"Long St",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String economyText = BuyerReceiptFormatter.text(economy);
		assertThat(economyText).contains("paxi economy — 7 to 9 business days");
		assertThat(economyText).contains("PEP2");
		assertThat(economyText).contains("Cape Town");
		assertThat(economyText).contains("Long St");

		String collectText = BuyerReceiptFormatter.text(defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z")));
		assertThat(collectText).contains("paxi economy — 7 to 9 business days");
		assertThat(collectText).contains("PEP1");
		assertThat(collectText).contains("Sea Point");
		assertThat(collectText).contains("Main Rd");
	}

	@Test
	void textPaxiSpeedShowsSlaAndPaxiFields() {
		Order order = order(
				ShipMethod.PAXI_SPEED,
				"SPD1",
				"Observatory",
				"Station Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		assertThat(text).contains("paxi speed — 3 to 5 business days");
		assertThat(text).contains("SPD1");
		assertThat(text).contains("Observatory");
		assertThat(text).contains("Station Rd");
	}

	@Test
	void textPaxiDoorShowsAddressOnlyNoIgnoredPaxiFields() {
		Order order = order(
				ShipMethod.PAXI_DOOR,
				"IGNORED",
				"Ignored",
				"Ignored",
				"12 Bree Street, Cape Town",
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		assertThat(text).contains("door-to-door");
		assertThat(text).contains("12 Bree Street");
		assertThat(text).contains("Cape Town");
		assertThat(text).doesNotContain("IGNORED");
		assertThat(text).doesNotContain("Ignored");
	}

	@Test
	void textPrivateShipShowsHandoverNotPrivateShipFeeTitle() {
		Order order = order(
				ShipMethod.PRIVATE_SHIP,
				null,
				null,
				null,
				null,
				35_000,
				0,
				35_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		assertThat(text).contains("private ship");
		assertThat(text).contains(
				"we will message you to arrange hand-over in cape town — garment only, no fee.");
		assertThat(text).doesNotContain("private ship R0.00");
	}

	@Test
	void textAndHtmlIncludeMarcusSectionLabels() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains("[ 01 — ORDER ]");
		assertThat(text).contains("[ 02 — DELIVERY ]");
		assertThat(html).contains("[ 01 — ORDER ]");
		assertThat(html).contains("[ 02 — DELIVERY ]");
	}

	@Test
	void textAndHtmlIncludeLegalFooterAfterCloser() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		String html = BuyerReceiptFormatter.html(order);
		assertThat(text).contains(CLOSER);
		assertThat(text).doesNotEndWith(CLOSER);
		assertThat(text).contains("not a vat vendor");
		assertThat(text).contains("GRISEUS REGIUS (PTY) LTD");
		assertThat(text).contains("trading as crosswithswag");
		assertThat(text).contains("reg 2026/655803/07");
		assertThat(text).doesNotContain("do not include vat");
		assertThat(text).doesNotContain("prices do not include vat");
		assertThat(html).contains("not a vat vendor");
		assertThat(html).contains("GRISEUS REGIUS (PTY) LTD");
		assertThat(html).contains("trading as crosswithswag");
		assertThat(html).contains("reg 2026/655803/07");
	}

	@Test
	void htmlIncludesReceivedHeadingAndClayAccentExactlyOnce() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(html).containsIgnoringCase("RECEIVED");
		assertThat(countOccurrences(html, "#8C5E4A")).isEqualTo(1);
	}

	@Test
	void htmlIsEmailSafeMarcusPosterLayout() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		String htmlLower = html.toLowerCase();
		assertThat(html).contains("#D6D1C4");
		assertThat(html).contains("#0A0A0A");
		assertThat(html).contains("Helvetica");
		assertThat(html).doesNotContain("Instrument Sans");
		assertThat(html).doesNotContain("fonts.googleapis.com");
		assertThat(html).contains("Arial");
		assertThat(html).containsIgnoringCase("<table");
		assertThat(html).satisfiesAnyOf(
				h -> assertThat(h).contains("600px"),
				h -> assertThat(h).contains("width=\"600\""));
		assertThat(html).contains("cid:" + MailPort.WORDMARK_CONTENT_ID);
		assertThat(html).containsIgnoringCase("alt=\"swag.\"");
		assertThat(html).contains("mailto:support@crosswithswag.co.za");
		assertThat(htmlLower).doesNotContain("<style");
		assertThat(htmlLower).doesNotContain("border-radius");
		assertThat(htmlLower).doesNotContain("prefers-color-scheme");
		assertThat(htmlLower).doesNotContain("<button");
		assertThat(html).satisfiesAnyOf(
				h -> assertThat(h).contains("-apple-system"),
				h -> assertThat(h).contains("Segoe UI"));
	}

	@Test
	void htmlEscapesProductNameWithSpecialCharacters() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("sku", "M", 1, 35_000, "A <B> & C", "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(html).doesNotContain("<B>");
		assertThat(html).contains("&lt;");
		assertThat(html).contains("&amp;");
		assertThat(html).contains("&gt;");
	}

	@Test
	void staffBodyAndCsvStayPinnedForDefaultPaxiCollectFixture() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(PaidOrderMailer.staffBody(order)).isEqualTo(PINNED_STAFF_BODY);
		assertThat(PaidOrderMailer.csv(order)).isEqualTo(PINNED_STAFF_CSV);
	}

	@Test
	void textNullProductNameFallsBackToUppercaseSku() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("fallback-sku", "M", 1, 35_000, null, "black")),
				Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(BuyerReceiptFormatter.text(order)).contains("FALLBACK-SKU");
	}

	@Test
	void textAndHtmlTolerateNullShippingFieldsWithoutThrowing() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				null,
				null,
				null,
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, null, null)),
				Instant.parse("2026-12-07T18:55:00Z"));
		assertThatCode(() -> BuyerReceiptFormatter.text(order)).doesNotThrowAnyException();
		assertThatCode(() -> BuyerReceiptFormatter.html(order)).doesNotThrowAnyException();
		assertThat(BuyerReceiptFormatter.text(order)).doesNotContain("null");
		assertThat(BuyerReceiptFormatter.html(order)).doesNotContain("null");
	}

	private static int countOccurrences(String haystack, String needle) {
		int count = 0;
		int index = 0;
		while ((index = haystack.indexOf(needle, index)) >= 0) {
			count++;
			index += needle.length();
		}
		return count;
	}

	private static Order defaultPaxiCollectOrder(Instant updatedAt) {
		return order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				updatedAt);
	}

	private static Order order(
			ShipMethod shipMethod,
			String paxiCode,
			String paxiName,
			String paxiAddress,
			String addressText,
			int subtotalCents,
			int shippingCents,
			int totalCents,
			List<OrderLine> lines,
			Instant updatedAt) {
		return order(
				"SWAG-MAIL1",
				shipMethod,
				paxiCode,
				paxiName,
				paxiAddress,
				addressText,
				subtotalCents,
				shippingCents,
				totalCents,
				lines,
				updatedAt);
	}

	private static Order order(
			String ref,
			ShipMethod shipMethod,
			String paxiCode,
			String paxiName,
			String paxiAddress,
			String addressText,
			int subtotalCents,
			int shippingCents,
			int totalCents,
			List<OrderLine> lines,
			Instant updatedAt) {
		Instant createdAt = updatedAt.minusSeconds(60);
		return new Order(
				UUID.randomUUID(),
				ref,
				OrderStatus.PAID,
				"buyer@example.com",
				"Buyer",
				"082",
				shipMethod,
				paxiCode,
				paxiName,
				paxiAddress,
				addressText,
				subtotalCents,
				shippingCents,
				totalCents,
				"ZAR",
				lines,
				createdAt,
				updatedAt);
	}
}