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

	@Test
	void subjectUsesMarcusReceiptEmDash() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(BuyerReceiptFormatter.subject(order)).isEqualTo("swag. receipt — SWAG-MAIL1");
	}

	@Test
	void textIncludesPaidInstantInJohannesburgLowercase() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		assertThat(text).contains("paid 7 dec 2026, 20:55 sast");
		assertThat(text).doesNotContain("Buyer");
	}

	@Test
	void textPaidDateUsesJohannesburgCalendarDayAtMidnightBoundary() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-06T22:00:00Z"));
		assertThat(BuyerReceiptFormatter.text(order)).contains("paid 7 dec 2026, 00:00 sast");
	}

	@Test
	void textIncludesStoredMoneyFiguresNotRecomputedFromLines() {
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
		assertThat(text).contains("R100.00");
		assertThat(text).contains("R60.00");
		assertThat(text).contains("R160.00");
		assertThat(text).contains("ZAR");
		assertThat(text).contains("unit R350.00");
		assertThat(text).contains("line R350.00");
	}

	@Test
	void textLineTotalUsesQtyTimesUnitPrice() {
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
	}

	@Test
	void textPaxiEconomyShippingShowsSlaAndPaxiFields() {
		Order order = order(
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
		String text = BuyerReceiptFormatter.text(order);
		assertThat(text).contains("paxi economy — 7 to 9 business days");
		assertThat(text).contains("PEP2");
		assertThat(text).contains("Cape Town");
		assertThat(text).contains("Long St");
	}

	@Test
	void textPaxiCollectUsesEconomySlaLabel() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(BuyerReceiptFormatter.text(order)).contains("paxi economy — 7 to 9 business days");
	}

	@Test
	void textPaxiSpeedShippingShowsSlaAndPaxiFields() {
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
	void textPaxiDoorShowsAddressOnlyNoPaxiFields() {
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
		assertThat(text).contains("12 Bree Street, Cape Town");
		assertThat(text).doesNotContain("IGNORED");
		assertThat(text).doesNotContain("Ignored");
	}

	@Test
	void textPrivateShipShowsFeeLineAndHandoverCopy() {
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
		assertThat(text).contains("private ship R0.00");
		assertThat(text).contains(
				"we will message you to arrange hand-over in cape town — garment only, no fee.");
	}

	@Test
	void textCloserMatchesMarcusCopy() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		assertThat(BuyerReceiptFormatter.text(order)).endsWith(CLOSER);
	}

	@Test
	void textNullProductNameFallsBackToSku() {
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
		assertThat(BuyerReceiptFormatter.text(order)).contains("fallback-sku");
	}

	@Test
	void textBlankColourwayIsOmitted() {
		Order order = order(
				ShipMethod.PAXI_COLLECT,
				"PEP1",
				"Sea Point",
				"Main Rd",
				null,
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "   ")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String text = BuyerReceiptFormatter.text(order);
		assertThat(text).doesNotContain("null");
		assertThat(text).contains("PRODUCT EXPRESS");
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

	@Test
	void htmlUsesBrandColoursFontAndTableLayout() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(html).contains("#D6D1C4");
		assertThat(html).contains("#0A0A0A");
		assertThat(html).contains("Instrument Sans");
		assertThat(html).contains("Helvetica");
		assertThat(html).contains("Arial");
		assertThat(html).containsIgnoringCase("<table");
		assertThat(html).contains("600px");
		assertThat(html).containsIgnoringCase("alt=\"swag.\"");
		assertThat(html).matches("(?is).*<img[^>]+alt=\"swag\\.\"[^>]*>.*");
	}

	@Test
	void htmlAvoidsButtonsRoundedCornersAndDarkModeHooks() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order).toLowerCase();
		assertThat(html).doesNotContain("border-radius");
		assertThat(html).doesNotContain("prefers-color-scheme");
		assertThat(html).doesNotContain("<button");
	}

	@Test
	void htmlUsesClayAccentAtMostOnce() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(countOccurrences(html, "#8C5E4A")).isLessThanOrEqualTo(1);
	}

	@Test
	void htmlEscapesUserAndCatalogueStrings() {
		Order order = order(
				ShipMethod.PAXI_DOOR,
				"PE\"P1",
				"Sea <script>alert(1)</script> Point",
				"Main & Rd",
				"addr \"quoted\"",
				35_000,
				6_000,
				41_000,
				List.of(new OrderLine(
						"sku-<script>",
						"M",
						1,
						35_000,
						"PRODUCT <script>alert('x')</script>",
						"black & tan")),
				Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(html).doesNotContain("<script>");
		assertThat(html).contains("&lt;script&gt;");
		assertThat(html).contains("&amp;");
	}

	@Test
	void htmlCloserMatchesMarcusCopyInTextContent() {
		Order order = defaultPaxiCollectOrder(Instant.parse("2026-12-07T18:55:00Z"));
		String html = BuyerReceiptFormatter.html(order);
		assertThat(html).contains("made to order — we will write again when it ships.");
		assertThat(html).contains("questions or changes: support@crosswithswag.co.za");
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
		Instant createdAt = updatedAt.minusSeconds(60);
		return new Order(
				UUID.randomUUID(),
				"SWAG-MAIL1",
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