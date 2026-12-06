package za.co.crosswithswag.api.infrastructure.mail;

import java.time.Duration;

/**
 * Bounded Resend HTTP timeouts so paid-order mail can stay inline on the ITN
 * request. Worst-case hold for one hanging send with a single retry is
 * CONNECT + READ + RETRY_BACKOFF + READ (~11.2s), inside a ~12s envelope.
 */
public final class ResendMailTimeouts {

	public static final Duration CONNECT = Duration.ofSeconds(3);
	public static final Duration READ = Duration.ofSeconds(4);
	public static final Duration RETRY_BACKOFF = Duration.ofMillis(200);

	private ResendMailTimeouts() {}
}
