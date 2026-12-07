package za.co.crosswithswag.api.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

class MailAttemptedAtMigrationTest {

	private static final Path V3_ATTEMPTED =
			Path.of("src/main/resources/db/migration/V3__orders_mail_attempted_at.sql");
	private static final Path V3_SENT = Path.of("src/main/resources/db/migration/V3__orders_mail_sent_at.sql");
	private static final Path V4 = Path.of("src/main/resources/db/migration/V4__orders_mail_attempted_at.sql");

	@Test
	void v3IsEditedInPlaceToMailAttemptedAtWithoutAV4() throws Exception {
		assertThat(V3_SENT).doesNotExist();
		assertThat(V4).doesNotExist();
		assertThat(V3_ATTEMPTED).exists();
		String sql = Files.readString(V3_ATTEMPTED);
		assertThat(sql).contains("mail_attempted_at");
		assertThat(sql).doesNotContain("mail_sent_at");
	}
}
