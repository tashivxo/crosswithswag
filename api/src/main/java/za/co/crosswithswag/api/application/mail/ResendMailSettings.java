package za.co.crosswithswag.api.application.mail;

public record ResendMailSettings(boolean configured) {

	public static ResendMailSettings fromApiKey(String apiKey) {
		return new ResendMailSettings(apiKey != null && !apiKey.isBlank());
	}
}
