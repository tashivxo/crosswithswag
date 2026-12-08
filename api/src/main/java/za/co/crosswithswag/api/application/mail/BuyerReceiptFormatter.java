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
	private static final String FONT_FAMILY =
			"'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
	private static final String CLOSER = """
			made to order — we will write again when it ships.
			questions or changes: support@crosswithswag.co.za""";
	private static final String FOOTER_LINE_1 =
			"GRISEUS REGIUS (PTY) LTD · trading as crosswithswag";
	private static final String FOOTER_LINE_2 =
			"reg 2026/655803/07 · Mowbray, Cape Town · not a vat vendor";

	private record ReceiptLine(String nameUpper, String detail, String lineTotal) {}

	private record ReceiptContent(
			String ref,
			String paidAt,
			List<ReceiptLine> lines,
			String subtotal,
			String shipping,
			String total,
			String currency,
			String shipMethodLabel,
			List<String> shippingLines) {}

	private BuyerReceiptFormatter() {}

	static String subject(Order order) {
		return "swag. receipt — " + order.ref();
	}

	static String text(Order order) {
		ReceiptContent c = content(order);
		StringBuilder sb = new StringBuilder();
		sb.append("ORDER\n");
		sb.append(c.ref()).append('\n');
		sb.append("PAID\n");
		sb.append(c.paidAt()).append("\n\n");
		sb.append("[ 01 — ORDER ]\n");
		for (ReceiptLine line : c.lines()) {
			sb.append(line.nameUpper()).append("  ").append(line.lineTotal()).append('\n');
			sb.append(line.detail()).append('\n');
		}
		sb.append('\n');
		sb.append("subtotal  ").append(c.subtotal()).append('\n');
		sb.append("delivery · ").append(c.shipMethodLabel()).append("  ").append(c.shipping()).append('\n');
		sb.append("TOTAL · ").append(c.currency()).append("  ").append(c.total()).append("\n\n");
		sb.append("[ 02 — DELIVERY ]\n");
		sb.append(c.shipMethodLabel()).append('\n');
		for (String line : c.shippingLines()) {
			sb.append(line).append('\n');
		}
		sb.append('\n');
		sb.append(CLOSER).append('\n');
		sb.append('\n');
		sb.append(FOOTER_LINE_1).append('\n');
		sb.append(FOOTER_LINE_2);
		return sb.toString();
	}

	static String html(Order order) {
		ReceiptContent c = content(order);
		String wordmarkCid = "cid:" + MailPort.WORDMARK_CONTENT_ID;
		String rule = "border-top:1px solid #0A0A0A;";
		String sectionLabel =
				"font-size:11px;font-weight:500;letter-spacing:0.08em;color:#575D61;";
		StringBuilder sb = new StringBuilder();
		sb.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\">");
		sb.append("<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;700&amp;display=swap\">");
		sb.append("</head><body ");
		sb.append("style=\"margin:0;padding:0;background-color:#D6D1C4;color:#0A0A0A;");
		sb.append("font-family:").append(FONT_FAMILY).append(";\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" ");
		sb.append("style=\"background-color:#D6D1C4;\"><tr><td align=\"center\" style=\"padding:24px 16px;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"600\" ");
		sb.append("style=\"max-width:600px;width:600px;\">");
		sb.append("<tr><td style=\"padding:48px 40px 56px;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\">");

		sb.append("<tr><td style=\"padding-bottom:69px;\">");
		sb.append("<img src=\"").append(wordmarkCid).append("\" alt=\"swag.\" width=\"108\" ");
		sb.append("style=\"display:block;border:0;width:108px;height:auto;\" /></td></tr>");

		sb.append("<tr><td style=\"padding-bottom:62px;font-size:56px;font-weight:700;line-height:1;letter-spacing:-0.04em;\">");
		sb.append("RECEIVED<span style=\"color:#8C5E4A;\">.</span></td></tr>");

		sb.append("<tr><td style=\"padding-bottom:28px;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\">");
		sb.append("<tr>");
		appendMetaCell(sb, "ORDER", escape(c.ref()), true);
		appendMetaCell(sb, "PAID", escape(c.paidAt()), false);
		sb.append("</tr></table></td></tr>");

		sb.append("<tr><td style=\"").append(rule).append("padding-top:20px;padding-bottom:24px;");
		sb.append(sectionLabel).append("\">[ 01 — ORDER ]</td></tr>");

		List<ReceiptLine> lines = c.lines();
		for (int i = 0; i < lines.size(); i++) {
			ReceiptLine line = lines.get(i);
			boolean lastLine = i == lines.size() - 1;
			sb.append("<tr><td style=\"padding:4px 0;\">");
			sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\">");
			sb.append("<tr>");
			sb.append("<td style=\"font-size:18px;font-weight:700;text-transform:uppercase;\">");
			sb.append(escape(line.nameUpper())).append("</td>");
			sb.append("<td align=\"right\" style=\"font-size:18px;font-weight:700;\">");
			sb.append(escape(line.lineTotal())).append("</td>");
			sb.append("</tr></table></td></tr>");
			sb.append("<tr><td style=\"padding:4px 0 ");
			sb.append(lastLine ? "48px" : "16px");
			sb.append(";font-size:14px;line-height:1.45;color:#575D61;\">");
			sb.append(escape(line.detail())).append("</td></tr>");
		}

		sb.append("<tr><td style=\"padding-top:0;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\">");
		appendMoneyRow(sb, "subtotal", c.subtotal(), false, false);
		appendMoneyRow(sb, "delivery · " + c.shipMethodLabel(), c.shipping(), false, false);
		appendMoneyRow(sb, "TOTAL · " + c.currency(), c.total(), true, true);
		sb.append("</table></td></tr>");

		sb.append("<tr><td style=\"").append(rule).append("padding-top:40px;padding-bottom:24px;");
		sb.append(sectionLabel).append("\">[ 02 — DELIVERY ]</td></tr>");
		sb.append("<tr><td style=\"padding:8px 0 10px;font-size:18px;font-weight:700;color:#0A0A0A;\">");
		sb.append(escape(c.shipMethodLabel())).append("</td></tr>");
		List<String> shippingLines = c.shippingLines();
		for (int i = 0; i < shippingLines.size(); i++) {
			boolean last = i == shippingLines.size() - 1;
			sb.append("<tr><td style=\"padding:0 0 ");
			sb.append(last ? "24px" : "6px");
			sb.append(";font-size:15px;line-height:1.45;color:#0A0A0A;\">");
			sb.append(escapeMultiline(shippingLines.get(i))).append("</td></tr>");
		}

		sb.append("<tr><td style=\"").append(rule).append("padding-top:28px;font-size:18px;line-height:1.4;font-weight:400;\">");
		sb.append("made to order — we will write again when it ships.</td></tr>");
		sb.append("<tr><td style=\"padding:12px 0 48px;font-size:14px;line-height:1.5;color:#575D61;\">");
		sb.append("questions or changes: ");
		sb.append("<a href=\"mailto:support@crosswithswag.co.za\" style=\"color:#575D61;text-decoration:underline;\">");
		sb.append("support@crosswithswag.co.za</a></td></tr>");

		sb.append("<tr><td style=\"font-size:12px;line-height:1.6;color:#575D61;\">");
		sb.append(escape(FOOTER_LINE_1)).append("<br />");
		sb.append(escape(FOOTER_LINE_2)).append("</td></tr>");

		sb.append("</table></td></tr></table></td></tr></table></body></html>");
		return sb.toString();
	}

	private static void appendMetaCell(StringBuilder sb, String label, String value, boolean valueBold) {
		sb.append("<td width=\"50%\" valign=\"top\" style=\"vertical-align:top;width:50%;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">");
		sb.append("<tr><td style=\"font-size:11px;font-weight:500;letter-spacing:0.14em;");
		sb.append("text-transform:uppercase;color:#575D61;\">");
		sb.append(escape(label)).append("</td></tr>");
		sb.append("<tr><td style=\"padding-top:8px;font-size:15px;font-weight:");
		sb.append(valueBold ? "700" : "400");
		sb.append(";letter-spacing:0;color:#0A0A0A;\">");
		sb.append(value).append("</td></tr>");
		sb.append("</table></td>");
	}

	private static void appendMoneyRow(
			StringBuilder sb, String label, String amount, boolean totalRow, boolean boldAmount) {
		sb.append("<tr>");
		sb.append("<td style=\"padding:");
		sb.append(totalRow ? "24px 0 0" : "4px 0");
		sb.append(";font-size:");
		sb.append(totalRow ? "11px" : "15px");
		sb.append(";font-weight:").append(totalRow ? "500" : "400").append(";");
		if (totalRow) {
			sb.append("letter-spacing:0.12em;text-transform:uppercase;vertical-align:bottom;");
		}
		sb.append("\">");
		sb.append(escape(label)).append("</td>");
		sb.append("<td align=\"right\" style=\"padding:");
		sb.append(totalRow ? "24px 0 0" : "4px 0");
		sb.append(";");
		if (totalRow) {
			sb.append("vertical-align:bottom;line-height:1;");
		}
		sb.append("font-size:");
		sb.append(totalRow ? "32px" : "15px");
		sb.append(";font-weight:").append(boldAmount ? "700" : "400").append(";\">");
		sb.append(escape(amount)).append("</td>");
		sb.append("</tr>");
	}

	private static ReceiptContent content(Order order) {
		List<ReceiptLine> lines = new ArrayList<>();
		for (OrderLine line : order.lines()) {
			lines.add(receiptLine(line));
		}
		String label;
		List<String> shippingExtras;
		switch (order.shipMethod()) {
			case PAXI_COLLECT, PAXI_ECONOMY -> {
				label = "paxi economy — 7 to 9 business days";
				shippingExtras = paxiExtras(order);
			}
			case PAXI_SPEED -> {
				label = "paxi speed — 3 to 5 business days";
				shippingExtras = paxiExtras(order);
			}
			case PAXI_DOOR -> {
				label = "door-to-door";
				shippingExtras = doorExtras(order);
			}
			case PRIVATE_SHIP -> {
				label = "private ship";
				shippingExtras = List.of(
						"we will message you to arrange hand-over in cape town — garment only, no fee.");
			}
			default -> throw new IllegalArgumentException("Unknown ship method: " + order.shipMethod());
		}
		return new ReceiptContent(
				order.ref(),
				formatPaidAt(order.updatedAt()),
				lines,
				money(order.subtotalCents()),
				money(order.shippingCents()),
				money(order.totalCents()),
				nullToEmpty(order.currency()),
				label,
				shippingExtras);
	}

	private static List<String> paxiExtras(Order order) {
		List<String> lines = new ArrayList<>();
		addIfNonBlank(lines, order.paxiCode());
		addIfNonBlank(lines, order.paxiName());
		addIfNonBlank(lines, order.paxiAddress());
		return lines;
	}

	private static List<String> doorExtras(Order order) {
		List<String> lines = new ArrayList<>();
		if (order.addressText() == null || order.addressText().isBlank()) {
			return lines;
		}
		String raw = order.addressText().trim();
		int comma = raw.indexOf(',');
		if (comma > 0 && comma < raw.length() - 1) {
			lines.add(raw.substring(0, comma).trim());
			lines.add(raw.substring(comma + 1).trim());
		} else {
			lines.add(raw);
		}
		return lines;
	}

	private static void addIfNonBlank(List<String> lines, String value) {
		if (value != null && !value.isBlank()) {
			lines.add(value.trim());
		}
	}

	private static ReceiptLine receiptLine(OrderLine line) {
		String nameUpper = lineNameUpper(line);
		String detail = lineDetail(line);
		String lineTotal = money(line.qty() * line.unitPriceCents());
		return new ReceiptLine(nameUpper, detail, lineTotal);
	}

	private static String lineNameUpper(OrderLine line) {
		if (line.productName() != null && !line.productName().isBlank()) {
			return line.productName().trim().toUpperCase(Locale.ROOT);
		}
		return nullToEmpty(line.sku()).toUpperCase(Locale.ROOT);
	}

	private static String lineDetail(OrderLine line) {
		String size = nullToEmpty(line.size());
		String qtyUnit = "size " + size + " · qty " + line.qty() + " · " + money(line.unitPriceCents()) + " each";
		if (line.colourwayName() != null && !line.colourwayName().isBlank()) {
			return line.colourwayName().trim() + " · " + qtyUnit;
		}
		return qtyUnit;
	}

	private static String formatPaidAt(Instant updatedAt) {
		Instant instant = updatedAt == null ? Instant.EPOCH : updatedAt;
		String formatted = PAID_AT.format(instant.atZone(JOHANNESBURG));
		return formatted.toLowerCase(Locale.ROOT) + " sast";
	}

	private static String money(int cents) {
		return "R" + String.format(Locale.ROOT, "%.2f", cents / 100.0);
	}

	private static String nullToEmpty(String value) {
		return value == null ? "" : value.trim();
	}

	private static String escapeMultiline(String raw) {
		return escape(raw).replace("\n", "<br />");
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