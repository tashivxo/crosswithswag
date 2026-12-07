package za.co.crosswithswag.api.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers(disabledWithoutDocker = true)
class MailAttemptedAtFlywayTest {

	@Container
	PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16")
			.withDatabaseName("swag")
			.withUsername("swag")
			.withPassword("swag_local");

	@Test
	void freshDatabaseAppliesV1ThroughV3() throws Exception {
		Flyway flyway = flyway();
		var result = flyway.migrate();
		assertThat(result.migrationsExecuted).isEqualTo(3);
		assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("3");

		try (Connection conn = connection();
				Statement st = conn.createStatement();
				ResultSet cols = st.executeQuery(
						"SELECT column_name FROM information_schema.columns "
								+ "WHERE table_name = 'orders' AND column_name IN ('mail_attempted_at', 'mail_sent_at')")) {
			assertThat(cols.next()).isTrue();
			assertThat(cols.getString("column_name")).isEqualTo("mail_attempted_at");
			assertThat(cols.next()).isFalse();
		}
	}

	@Test
	void upgradeFromV2LeavesExistingPaidAndCreatedRowsNull() throws Exception {
		Flyway.configure()
				.dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
				.locations("classpath:db/migration")
				.target(MigrationVersion.fromVersion("2"))
				.load()
				.migrate();

		UUID paidId = UUID.randomUUID();
		UUID createdId = UUID.randomUUID();
		try (Connection conn = connection()) {
			insertOrder(conn, paidId, "SWAG-UKAKFK", "PAID", "pf-ukakfk");
			insertOrder(conn, createdId, "SWAG-CREAT1", "CREATED", null);
		}

		var result = flyway().migrate();
		assertThat(result.migrationsExecuted).isEqualTo(1);
		assertThat(flyway().info().current().getVersion().getVersion()).isEqualTo("3");

		try (Connection conn = connection();
				PreparedStatement ps = conn.prepareStatement(
						"SELECT ref, status, mail_attempted_at FROM orders WHERE ref IN (?, ?) ORDER BY ref")) {
			ps.setString(1, "SWAG-CREAT1");
			ps.setString(2, "SWAG-UKAKFK");
			try (ResultSet rs = ps.executeQuery()) {
				assertThat(rs.next()).isTrue();
				assertThat(rs.getString("ref")).isEqualTo("SWAG-CREAT1");
				assertThat(rs.getString("status")).isEqualTo("CREATED");
				assertThat(rs.getObject("mail_attempted_at")).isNull();
				assertThat(rs.next()).isTrue();
				assertThat(rs.getString("ref")).isEqualTo("SWAG-UKAKFK");
				assertThat(rs.getString("status")).isEqualTo("PAID");
				assertThat(rs.getObject("mail_attempted_at")).isNull();
				assertThat(rs.next()).isFalse();
			}
		}
	}

	private Flyway flyway() {
		return Flyway.configure()
				.dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
				.locations("classpath:db/migration")
				.load();
	}

	private Connection connection() throws Exception {
		return DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
	}

	private static void insertOrder(Connection conn, UUID id, String ref, String status, String pfPaymentId)
			throws Exception {
		try (PreparedStatement ps = conn.prepareStatement(
				"INSERT INTO orders (id, ref, status, email, name, phone, ship_method, "
						+ "subtotal_cents, shipping_cents, total_cents, currency, payfast_payment_id, "
						+ "created_at, updated_at) "
						+ "VALUES (?, ?, ?, 'buyer@example.com', 'Buyer', '082', 'PAXI_COLLECT', "
						+ "35000, 6000, 41000, 'ZAR', ?, NOW(), NOW())")) {
			ps.setObject(1, id);
			ps.setString(2, ref);
			ps.setString(3, status);
			ps.setString(4, pfPaymentId);
			ps.executeUpdate();
		}
	}
}
