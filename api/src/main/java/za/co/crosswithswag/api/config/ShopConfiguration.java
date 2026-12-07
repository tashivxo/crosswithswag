package za.co.crosswithswag.api.config;

import java.io.IOException;
import java.net.http.HttpClient;
import java.nio.file.Path;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import za.co.crosswithswag.api.application.checkout.CheckoutService;
import za.co.crosswithswag.api.application.checkout.ShippingCalculator;
import za.co.crosswithswag.api.application.mail.MailPort;
import za.co.crosswithswag.api.application.mail.PaidOrderMailer;
import za.co.crosswithswag.api.application.mail.RecordingMailPort;
import za.co.crosswithswag.api.application.mail.ResendMailSettings;
import za.co.crosswithswag.api.application.order.OrderRefGenerator;
import za.co.crosswithswag.api.application.order.OrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastItnService;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.catalog.Catalog;
import za.co.crosswithswag.api.domain.catalog.CatalogPricingService;
import za.co.crosswithswag.api.infrastructure.catalog.JsonCatalogRepository;
import za.co.crosswithswag.api.infrastructure.mail.ResendMailPort;
import za.co.crosswithswag.api.infrastructure.mail.ResendMailTimeouts;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

@Configuration
public class ShopConfiguration {

	private static final Logger log = LoggerFactory.getLogger(ShopConfiguration.class);

	@Bean
	Catalog catalog(@Value("${app.catalog-path}") String catalogPath) throws IOException {
		return new JsonCatalogRepository(Path.of(catalogPath)).load();
	}

	@Bean
	CatalogPricingService catalogPricingService(Catalog catalog) {
		return new CatalogPricingService(catalog);
	}

	@Bean
	ShippingCalculator shippingCalculator(@Value("${app.shipping.paxi-cents}") int paxiCents) {
		return new ShippingCalculator(paxiCents);
	}

	@Bean
	OrderRefGenerator orderRefGenerator() {
		return new OrderRefGenerator(Math::random);
	}

	@Bean
	CheckoutService checkoutService(
			Catalog catalog,
			CatalogPricingService pricing,
			ShippingCalculator shippingCalculator,
			OrderRepository orderRepository,
			OrderRefGenerator refGenerator,
			PaymentProvider paymentProvider) {
		return new CheckoutService(
				catalog, pricing, shippingCalculator, orderRepository, refGenerator, paymentProvider);
	}

	@Bean
	PayfastProperties payfastProperties(
			@Value("${app.payfast.merchant-id}") String merchantId,
			@Value("${app.payfast.merchant-key}") String merchantKey,
			@Value("${app.payfast.passphrase}") String passphrase,
			@Value("${app.payfast.sandbox}") boolean sandbox,
			@Value("${app.payfast.return-url}") String returnUrl,
			@Value("${app.payfast.cancel-url}") String cancelUrl,
			@Value("${app.payfast.notify-url}") String notifyUrl) {
		return new PayfastProperties(
				merchantId, merchantKey, passphrase, sandbox, returnUrl, cancelUrl, notifyUrl);
	}

	@Bean
	PayfastSignature payfastSignature() {
		return new PayfastSignature();
	}

	@Bean
	PaymentProvider paymentProvider(
			PayfastProperties properties, PayfastSignature signature, OrderRepository orderRepository) {
		HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
		JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
		requestFactory.setReadTimeout(Duration.ofSeconds(10));
		RestClient restClient = RestClient.builder().requestFactory(requestFactory).build();
		return new PayfastPaymentProvider(properties, signature, orderRepository, restClient);
	}

	@Bean
	PayfastItnService payfastItnService(
			OrderRepository orderRepository,
			PaymentProvider paymentProvider,
			PaidOrderMailer paidOrderMailer,
			PlatformTransactionManager transactionManager) {
		return new PayfastItnService(
				orderRepository, paymentProvider, paidOrderMailer, new TransactionTemplate(transactionManager));
	}

	@Bean
	PaidOrderMailer paidOrderMailer(MailPort mailPort, @Value("${app.mail.orders-to}") String ordersTo) {
		return new PaidOrderMailer(mailPort, ordersTo);
	}

	@Bean
	ResendMailSettings resendMailSettings(@Value("${app.mail.resend-api-key:}") String resendApiKey) {
		return ResendMailSettings.fromApiKey(resendApiKey);
	}

	@Bean
	MailPort mailPort(
			@Value("${app.mail.resend-api-key:}") String resendApiKey,
			@Value("${app.mail.from}") String from) {
		if (resendApiKey == null || resendApiKey.isBlank()) {
			log.warn("order mail disabled: RESEND_API_KEY empty");
			return new RecordingMailPort();
		}
		HttpClient resendHttp =
				HttpClient.newBuilder().connectTimeout(ResendMailTimeouts.CONNECT).build();
		JdkClientHttpRequestFactory resendRequestFactory = new JdkClientHttpRequestFactory(resendHttp);
		resendRequestFactory.setReadTimeout(ResendMailTimeouts.READ);
		RestClient resendClient = RestClient.builder()
				.requestFactory(resendRequestFactory)
				.baseUrl("https://api.resend.com")
				.defaultHeader("Authorization", "Bearer " + resendApiKey)
				.build();
		return new ResendMailPort(resendClient, from);
	}
}
