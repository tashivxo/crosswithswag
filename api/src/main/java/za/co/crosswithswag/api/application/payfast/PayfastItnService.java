package za.co.crosswithswag.api.application.payfast;

import java.time.Instant;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import za.co.crosswithswag.api.application.mail.PaidOrderMailer;
import za.co.crosswithswag.api.application.order.OrderRepository;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.order.Order;
import za.co.crosswithswag.api.domain.order.OrderStatus;

public class PayfastItnService {

	private static final Logger log = LoggerFactory.getLogger(PayfastItnService.class);

	private final OrderRepository orderRepository;
	private final PaymentProvider paymentProvider;
	private final PaidOrderMailer mailer;
	private final TransactionOperations transactions;

	public PayfastItnService(
			OrderRepository orderRepository, PaymentProvider paymentProvider, PaidOrderMailer mailer) {
		this(orderRepository, paymentProvider, mailer, TransactionOperations.withoutTransaction());
	}

	public PayfastItnService(
			OrderRepository orderRepository,
			PaymentProvider paymentProvider,
			PaidOrderMailer mailer,
			TransactionOperations transactions) {
		this.orderRepository = orderRepository;
		this.paymentProvider = paymentProvider;
		this.mailer = mailer;
		this.transactions = transactions;
	}

	public PaymentProvider.ItnVerdict handle(Map<String, String> params) {
		PaymentProvider.ItnVerdict verdict = paymentProvider.verifyItn(params);
		if (verdict == PaymentProvider.ItnVerdict.FAILED) {
			log.warn("PayFast ITN failed for m_payment_id={}", params.get("m_payment_id"));
			return verdict;
		}
		if (verdict == PaymentProvider.ItnVerdict.INVALID) {
			transactions.executeWithoutResult(status -> recordInvalidValidate(params));
			log.warn("PayFast ITN validate INVALID for m_payment_id={}", params.get("m_payment_id"));
			return verdict;
		}
		if (verdict == PaymentProvider.ItnVerdict.RETRY) {
			log.warn("PayFast ITN validate unavailable for m_payment_id={}", params.get("m_payment_id"));
			return verdict;
		}
		if (verdict != PaymentProvider.ItnVerdict.PAID) {
			log.info("PayFast ITN ignored m_payment_id={}", params.get("m_payment_id"));
			return PaymentProvider.ItnVerdict.IGNORED;
		}
		return transactions.execute(status -> persistPaid(params));
	}

	private void recordInvalidValidate(Map<String, String> params) {
		String ref = params.get("m_payment_id");
		if (ref == null) {
			return;
		}
		orderRepository.findByRefForUpdate(ref).ifPresent(order -> {
			if (order.status() == OrderStatus.CREATED) {
				order.markPaymentFailed(
						"PayFast validate INVALID", params.toString(), Instant.now());
				orderRepository.save(order);
			}
		});
	}

	private PaymentProvider.ItnVerdict persistPaid(Map<String, String> params) {
		String ref = params.get("m_payment_id");
		Order order = orderRepository.findByRefForUpdate(ref).orElse(null);
		if (order == null) {
			return PaymentProvider.ItnVerdict.IGNORED;
		}
		if (order.status() == OrderStatus.PAID) {
			log.info("PayFast ITN idempotent for ref={}", ref);
			return PaymentProvider.ItnVerdict.PAID;
		}
		if (order.status() != OrderStatus.CREATED && order.status() != OrderStatus.FAILED) {
			log.info("PayFast ITN late/ignored for ref={} status={}", ref, order.status());
			return PaymentProvider.ItnVerdict.PAID;
		}
		Instant now = Instant.now();
		order.markPaid(params.get("pf_payment_id"), params.toString(), now);
		order.markMailAttempted(now);
		orderRepository.save(order);
		schedulePaidMails(order);
		log.info("PayFast ITN marked PAID ref={}", ref);
		return PaymentProvider.ItnVerdict.PAID;
	}

	private void schedulePaidMails(Order order) {
		// Stay on the ITN request thread (after-commit, before the HTTP response).
		// Do not defer past the response: a restart in that gap would drop the email.
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					try {
						mailer.sendPaidMails(order);
					} catch (RuntimeException ex) {
						log.error("PayFast ITN paid mail failed ref={}", order.ref(), ex);
					}
				}
			});
		} else {
			try {
				mailer.sendPaidMails(order);
			} catch (RuntimeException ex) {
				log.error("PayFast ITN paid mail failed ref={}", order.ref(), ex);
			}
		}
	}
}