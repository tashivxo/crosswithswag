package za.co.crosswithswag.api.application.mail;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.ShipMethod;

class BuyerReceiptFormatter {

	private static final ZoneId JOHANNESBURG = ZoneId.of("Africa/Johannesburg");
	private static final DateTimeFormatter PAID_AT =
			DateTimeFormatter.ofPattern("d MMM uuuu, HH:mm", Locale.ENGLISH);
	private static final String CLOSER = """
			made to order — we will write again when it ships.
			questions or changes: support@crosswithswag.co.za""";

	private BuyerReceiptFormatter() {}

	static String subject(Order order) {
		return "swag. receipt — " + order.ref();
	}

	static String text(Order order) {
		StringBuilder sb = new StringBuilder();
		for (OrderLine line : order.lines()) {
			sb.append(lineBlock(line)).append('\n');
		}
		sb.append('\n');
		for (String row : totalLines(order)) {
			sb.append(row).append('\n');
		}
		sb.append('\n');
		sb.append(String.join("\n", shippingLines(order)));
		sb.append('\n');
		sb.append(paidLine(order.updatedAt())).append('\n');
		sb.append('\n');
		sb.append(CLOSER);
		return sb.toString();
	}

	static String html(Order order) {
		String wordmarkCid = "cid:" + MailPort.WORDMARK_CONTENT_ID;
		StringBuilder sb = new StringBuilder();
		sb.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body ");
		sb.append("style=\"margin:0;padding:0;background-color:#D6D1C4;color:#0A0A0A;");
		sb.append("font-family:'Instrument Sans',Helvetica,Arial,sans-serif;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" ");
		sb.append("style=\"background-color:#D6D1C4;\"><tr><td align=\"center\" style=\"padding:24px 16px;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"600\" ");
		sb.append("style=\"max-width:600px;width:600px;\">");
		sb.append("<tr><td style=\"padding-bottom:24px;\">");
		sb.append("<img src=\"").append(wordmarkCid).append("\" alt=\"swag.\" style=\"display:block;border:0;height:auto;\" />");
		sb.append("</td></tr>");
		for (OrderLine line : order.lines()) {
			appendHtmlRow(sb, escape(lineBlock(line)));
		}
		appendHtmlRow(sb, joinHtmlLines(totalLines(order)));
		appendHtmlRow(sb, joinHtmlLines(shippingLines(order)));
		appendHtmlRow(sb, escape(paidLine(order.updatedAt())));
		appendHtmlRow(sb, closerHtml());
		sb.append("</table></td></tr></table></body></html>");
		return sb.toString();
	}

	private static void appendHtmlRow(StringBuilder sb, String cellHtml) {
		sb.append("<tr><td style=\"padding:12px 0;border-top:1px solid #0A0A0A;font-size:14px;line-height:1.6;\">");
		sb.append(cellHtml);
		sb.append("</td></tr>");
	}

	private static String joinHtmlLines(List<String> lines) {
		StringBuilder sb = new StringBuilder();
		for (int i = 0; i < lines.size(); i++) {
			if (i > 0) {
				sb.append("<br />");
			}
			sb.append(escape(lines.get(i)));
		}
		return sb.toString();
	}

	private static String closerHtml() {
		String[] rows = CLOSER.split("\n");
		StringBuilder sb = new StringBuilder();
		for (int i = 0; i < rows.length; i++) {
			if (i > 0) {
				sb.append("<br />");
			}
			sb.append(escape(rows[i]));
		}
		return sb.toString();
	}

	private static String lineBlock(OrderLine line) {
		StringBuilder sb = new StringBuilder(productLabel(line));
		if (hasColourway(line)) {
			sb.append(' ').append(line.colourwayName().trim());
		}
		sb.append(' ').append(nullToEmpty(line.size()));
		sb.append(" qty ").append(line.qty());
		sb.append(" unit ").append(money(line.unitPriceCents()));
		sb.append(" line ").append(money(line.qty() * line.unitPriceCents()));
		return sb.toString();
	}

	private static List<String> totalLines(Order order) {
		return List.of(
				"subtotal " + money(order.subtotalCents()),
				"shipping " + money(order.shippingCents()),
				"total " + money(order.totalCents()),
				nullToEmpty(order.currency()));
	}

	private static List<String> shippingLines(Order order) {
		List<String> lines = new ArrayList<>();
		switch (order.shipMethod()) {
			case PAXI_COLLECT, PAXI_ECONOMY -> {
				lines.add("paxi economy — 7 to 9 business days");
				addPaxiFieldLines(lines, order);
			}
			case PAXI_SPEED -> {
				lines.add("paxi speed — 3 to 5 business days");
				addPaxiFieldLines(lines, order);
			}
			case PAXI_DOOR -> {
				lines.add("door-to-door");
				String address = nullToEmpty(order.addressText());
				if (!address.isEmpty()) {
					lines.add(address);
				}
			}
			case PRIVATE_SHIP -> {
				lines.add("private ship " + money(order.shippingCents()));
				lines.add("we will message you to arrange hand-over in cape town — garment only, no fee.");
			}
		}
		return lines;
	}

	private static void addPaxiFieldLines(List<String> lines, Order order) {
		String code = nullToEmpty(order.paxiCode());
		String name = nullToEmpty(order.paxiName());
		String address = nullToEmpty(order.paxiAddress());
		if (!code.isEmpty()) {
			lines.add(code);
		}
		if (!name.isEmpty()) {
			lines.add(name);
		}
		if (!address.isEmpty()) {
			lines.add(address);
		}
	}

	private static String productLabel(OrderLine line) {
		if (line.productName() != null && !line.productName().isBlank()) {
			return line.productName().trim();
		}
		return nullToEmpty(line.sku());
	}

	private static boolean hasColourway(OrderLine line) {
		return line.colourwayName() != null && !line.colourwayName().isBlank();
	}

	private static String paidLine(Instant updatedAt) {
		Instant instant = updatedAt == null ? Instant.EPOCH : updatedAt;
		String formatted = PAID_AT.format(instant.atZone(JOHANNESBURG));
		return "paid " + formatted.toLowerCase(Locale.ROOT) + " sast";
	}

	private static String money(int cents) {
		return "R" + String.format(Locale.ROOT, "%.2f", cents / 100.0);
	}

	private static String nullToEmpty(String value) {
		return value == null ? "" : value.trim();
	}

	private static String escape(String raw) {
		if (raw == null || raw.isEmpty()) {
			return "";
		}
		StringBuilder sb = new StringBuilder(raw.length());
		for (int i = 0; i < raw.length(); i++) {
			char c = raw.charAt(i);
			switch (c) {
				case '&' -> sb.append("&amp;");
				case '<' -> sb.append("&lt;");
				case '>' -> sb.append("&gt;");
				case '"' -> sb.append("&quot;");
				case '\'' -> sb.append("&#39;");
				default -> sb.append(c);
			}
		}
		return sb.toString();
	}
}