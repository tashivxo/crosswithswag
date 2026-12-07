package za.co.crosswithswag.api.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import za.co.crosswithswag.api.application.mail.PaidOrderMailer;
import za.co.crosswithswag.api.application.mail.RecordingMailPort;
import za.co.crosswithswag.api.application.order.InMemoryOrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderLine;
import za.co.crosswithswag.api.domain.order.OrderStatus;
import za.co.crosswithswag.api.domain.order.ShipMethod;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

class PayfastItnMailAfterCommitTest {

	@Test
	void paidMailsSentOnlyAfterTransactionCommits() {
		InMemoryOrderRepository repository = new InMemoryOrderRepository();
		RecordingMailPort mail = new RecordingMailPort();
		PayfastSignature signature = new PayfastSignature();
		AtomicBoolean mailDuringTx = new AtomicBoolean();

		TransactionOperations transactions = new TransactionOperations() {
			@Override
			public <T> T execute(TransactionCallback<T> action) {
				TransactionSynchronizationManager.initSynchronization();
				try {
					T result = action.doInTransaction(null);
					for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
						sync.afterCommit();
					}
					return result;
				} finally {
					TransactionSynchronizationManager.clear();
				}
			}
		};

		PaidOrderMailer mailer = new PaidOrderMailer(mail, "orders@crosswithswag.co.za") {
			@Override
			public void sendPaidMails(Order order) {
				mailDuringTx.set(TransactionSynchronizationManager.isActualTransactionActive());
				super.sendPaidMails(order);
			}
		};

		var props = new PayfastProperties(
				"10000100",
				"merchant-key",
				"testphrase",
				true,
				"http://localhost/return",
				"http://localhost/cancel",
				"http://localhost/itn");
		var provider = new PayfastPaymentProvider(props, signature, repository, (url, form) -> "VALID");
		var itnService = new PayfastItnService(repository, provider, mailer, transactions);

		Order order = saveCreatedOrder(repository);
		assertThat(itnService.handle(signedItn(signature, order.ref()))).isEqualTo(PaymentProvider.ItnVerdict.PAID);
		assertThat(mailDuringTx).isFalse();
		assertThat(mail.sent()).hasSize(2);
	}

	private static Order saveCreatedOrder(InMemoryOrderRepository repository) {
		Instant now = Instant.now();
		Order order = new Order(
				UUID.randomUUID(),
				"SWAG-CMT1",
				OrderStatus.CREATED,
				"buyer@example.com",
				"Buyer",
				"082",
				ShipMethod.PAXI_COLLECT,
				"P1",
				null,
				null,
				null,
				35_000,
				6_000,
				41_000,
				"ZAR",
				List.of(new OrderLine("express-dispatch-black", "M", 1, 35_000, "PRODUCT EXPRESS", "black")),
				now,
				now);
		return repository.save(order);
	}

	private static Map<String, String> signedItn(PayfastSignature signature, String ref) {
		Map<String, String> params = new java.util.LinkedHashMap<>();
		params.put("m_payment_id", ref);
		params.put("pf_payment_id", "888");
		params.put("payment_status", "COMPLETE");
		params.put("item_name", "SWAG order");
		params.put("amount_gross", "410.00");
		params.put("merchant_id", "10000100");
		params.put("signature", signature.forItn(params, "testphrase"));
		return params;
	}
}