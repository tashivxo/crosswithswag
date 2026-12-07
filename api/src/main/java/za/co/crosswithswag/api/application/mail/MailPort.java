package za.co.crosswithswag.api.application.mail;

public interface MailPort {

	String WORDMARK_CONTENT_ID = "swag-wordmark";

	void send(MailMessage message);

	record MailMessage(
			String to,
			String subject,
			String body,
			String attachmentCsv,
			String htmlBody,
			boolean embedWordmark) {
		public MailMessage(String to, String subject, String body, String attachmentCsv) {
			this(to, subject, body, attachmentCsv, null, false);
		}

		public MailMessage(String to, String subject, String body, String attachmentCsv, String htmlBody) {
			this(to, subject, body, attachmentCsv, htmlBody, false);
		}
	}
}