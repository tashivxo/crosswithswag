package za.co.crosswithswag.api.application.mail;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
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
		boolean showLineMoney = showLineMoney(order);
		for (OrderLine line : order.lines()) {
			appendLineText(sb, line, showLineMoney);
			sb.append('\n');
		}
		sb.append('\n');
		sb.append("subtotal ").append(money(order.subtotalCents())).append('\n');
		sb.append("shipping ").append(money(order.shippingCents())).append('\n');
		sb.append("total ").append(money(order.totalCents())).append('\n');
		sb.append(nullToEmpty(order.currency())).append('\n');
		sb.append('\n');
		appendShippingText(sb, order);
		sb.append('\n');
		sb.append(paidLine(order.updatedAt())).append('\n');
		sb.append('\n');
		sb.append(CLOSER);
		return sb.toString();
	}

	static String html(Order order) {
		boolean showLineMoney = showLineMoney(order);
		StringBuilder sb = new StringBuilder();
		sb.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body ");
		sb.append("style=\"margin:0;padding:0;background-color:#D6D1C4;color:#0A0A0A;");
		sb.append("font-family:'Instrument Sans',Helvetica,Arial,sans-serif;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"100%\" ");
		sb.append("style=\"background-color:#D6D1C4;\"><tr><td align=\"center\" style=\"padding:24px 16px;\">");
		sb.append("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" width=\"600\" ");
		sb.append("style=\"max-width:600px;width:600px;\">");
		sb.append("<tr><td style=\"padding-bottom:24px;\">");
		sb.append("<img src=\"cid:swag-wordmark\" alt=\"swag.\" style=\"display:block;border:0;height:auto;\" />");
		sb.append("</td></tr>");
		for (OrderLine line : order.lines()) {
			sb.append("<tr><td style=\"padding:12px 0;border-top:1px solid #0A0A0A;font-size:14px;line-height:1.5;\">");
			appendLineHtml(sb, line, showLineMoney);
			sb.append("</td></tr>");
		}
		sb.append("<tr><td style=\"padding:12px 0;border-top:1px solid #0A0A0A;font-size:14px;line-height:1.6;\">");
		sb.append("subtotal ").append(escape(money(order.subtotalCents()))).append("<br />");
		sb.append("shipping ").append(escape(money(order.shippingCents()))).append("<br />");
		sb.append("total ").append(escape(money(order.totalCents()))).append("<br />");
		sb.append(escape(nullToEmpty(order.currency())));
		sb.append("</td></tr>");
		sb.append("<tr><td style=\"padding:12px 0;border-top:1px solid #0A0A0A;font-size:14px;line-height:1.6;\">");
		appendShippingHtml(sb, order);
		sb.append("</td></tr>");
		sb.append("<tr><td style=\"padding:12px 0;border-top:1px solid #0A0A0A;font-size:14px;line-height:1.6;\">");
		sb.append(escape(paidLine(order.updatedAt())));
		sb.append("</td></tr>");
		sb.append("<tr><td style=\"padding:12px 0;border-top:1px solid #0A0A0A;font-size:14px;line-height:1.6;\">");
		sb.append(escape("made to order — we will write again when it ships.")).append("<br />");
		sb.append(escape("questions or changes: support@crosswithswag.co.za"));
		sb.append("</td></tr>");
		sb.append("</table></td></tr></table></body></html>");
		return sb.toString();
	}

	private static boolean showLineMoney(Order order) {
		int sum = 0;
		for (OrderLine line : order.lines()) {
			sum += line.qty() * line.unitPriceCents();
		}
		return sum == order.subtotalCents();
	}

	private static void appendLineText(StringBuilder sb, OrderLine line, boolean showLineMoney) {
		sb.append(productLabel(line));
		if (hasColourway(line)) {
			sb.append(' ').append(line.colourwayName().trim());
		}
		sb.append(' ').append(nullToEmpty(line.size()));
		sb.append(" qty ").append(line.qty());
		if (showLineMoney) {
			sb.append(" unit ").append(money(line.unitPriceCents()));
			sb.append(" line ").append(money(line.qty() * line.unitPriceCents()));
		}
	}

	private static void appendLineHtml(StringBuilder sb, OrderLine line, boolean showLineMoney) {
		sb.append(escape(productLabel(line)));
		if (hasColourway(line)) {
			sb.append(' ').append(escape(line.colourwayName().trim()));
		}
		sb.append(' ').append(escape(nullToEmpty(line.size())));
		sb.append(" qty ").append(line.qty());
		if (showLineMoney) {
			sb.append(" unit ").append(escape(money(line.unitPriceCents())));
			sb.append(" line ").append(escape(money(line.qty() * line.unitPriceCents())));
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

	private static void appendShippingText(StringBuilder sb, Order order) {
		switch (order.shipMethod()) {
			case PAXI_COLLECT, PAXI_ECONOMY -> {
				sb.append("paxi economy — 7 to 9 business days");
				appendPaxiFieldsText(sb, order);
			}
			case PAXI_SPEED -> {
				sb.append("paxi speed — 3 to 5 business days");
				appendPaxiFieldsText(sb, order);
			}
			case PAXI_DOOR -> {
				sb.append("door-to-door");
				String address = nullToEmpty(order.addressText());
				if (!address.isEmpty()) {
					sb.append('\n').append(address);
				}
			}
			case PRIVATE_SHIP -> {
				sb.append("private ship ").append(money(order.shippingCents()));
				sb.append('\n');
				sb.append("we will message you to arrange hand-over in cape town — garment only, no fee.");
			}
		}
	}

	private static void appendPaxiFieldsText(StringBuilder sb, Order order) {
		String code = nullToEmpty(order.paxiCode());
		String name = nullToEmpty(order.paxiName());
		String address = nullToEmpty(order.paxiAddress());
		if (!code.isEmpty()) {
			sb.append('\n').append(code);
		}
		if (!name.isEmpty()) {
			sb.append('\n').append(name);
		}
		if (!address.isEmpty()) {
			sb.append('\n').append(address);
		}
	}

	private static void appendShippingHtml(StringBuilder sb, Order order) {
		switch (order.shipMethod()) {
			case PAXI_COLLECT, PAXI_ECONOMY -> {
				sb.append(escape("paxi economy — 7 to 9 business days"));
				appendPaxiFieldsHtml(sb, order);
			}
			case PAXI_SPEED -> {
				sb.append(escape("paxi speed — 3 to 5 business days"));
				appendPaxiFieldsHtml(sb, order);
			}
			case PAXI_DOOR -> {
				sb.append(escape("door-to-door"));
				String address = nullToEmpty(order.addressText());
				if (!address.isEmpty()) {
					sb.append("<br />").append(escape(address));
				}
			}
			case PRIVATE_SHIP -> {
				sb.append(escape("private ship " + money(order.shippingCents())));
				sb.append("<br />");
				sb.append(escape("we will message you to arrange hand-over in cape town — garment only, no fee."));
			}
		}
	}

	private static void appendPaxiFieldsHtml(StringBuilder sb, Order order) {
		String code = nullToEmpty(order.paxiCode());
		String name = nullToEmpty(order.paxiName());
		String address = nullToEmpty(order.paxiAddress());
		if (!code.isEmpty()) {
			sb.append("<br />").append(escape(code));
		}
		if (!name.isEmpty()) {
			sb.append("<br />").append(escape(name));
		}
		if (!address.isEmpty()) {
			sb.append("<br />").append(escape(address));
		}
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