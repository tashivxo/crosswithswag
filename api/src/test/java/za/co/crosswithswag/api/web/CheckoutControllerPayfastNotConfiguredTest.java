package za.co.crosswithswag.api.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import za.co.crosswithswag.api.application.checkout.CheckoutFacade;
import za.co.crosswithswag.api.application.checkout.CheckoutService;
import za.co.crosswithswag.api.application.checkout.ShippingCalculator;
import za.co.crosswithswag.api.application.order.InMemoryOrderRepository;
import za.co.crosswithswag.api.application.order.OrderRefGenerator;
import za.co.crosswithswag.api.application.order.OrderRepository;
import za.co.crosswithswag.api.application.payfast.PayfastProperties;
import za.co.crosswithswag.api.application.payment.PaymentProvider;
import za.co.crosswithswag.api.domain.catalog.Catalog;
import za.co.crosswithswag.api.domain.catalog.CatalogPricingService;
import za.co.crosswithswag.api.infrastructure.catalog.JsonCatalogRepository;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastPaymentProvider;
import za.co.crosswithswag.api.infrastructure.payfast.PayfastSignature;

@WebMvcTest(CheckoutController.class)
@Import({GlobalExceptionHandler.class, CheckoutFacade.class, CheckoutControllerPayfastNotConfiguredTest.CheckoutContext.class})
class CheckoutControllerPayfastNotConfiguredTest {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void payfastNotConfiguredReturns400() throws Exception {
		mockMvc.perform(post("/v1/checkout")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "name": "Marcus",
								  "email": "marcus@example.com",
								  "phone": "082",
								  "shipMethod": "PAXI_COLLECT",
								  "paxiCode": "PEP1",
								  "lines": [{"sku": "express-dispatch-black", "size": "M", "qty": 1}]
								}
								"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("PayFast is not configured"));
	}

	@TestConfiguration
	static class CheckoutContext {

		@Bean
		Catalog catalog() throws IOException {
			return new JsonCatalogRepository().loadFromClasspath("catalog.json");
		}

		@Bean
		CatalogPricingService catalogPricingService(Catalog catalog) {
			return new CatalogPricingService(catalog);
		}

		@Bean
		ShippingCalculator shippingCalculator() {
			return new ShippingCalculator(6_000);
		}

		@Bean
		OrderRepository orderRepository() {
			return new InMemoryOrderRepository();
		}

		@Bean
		OrderRefGenerator orderRefGenerator() {
			return new OrderRefGenerator(() -> 0.123456);
		}

		@Bean
		PaymentProvider paymentProvider() {
			PayfastProperties unconfigured = new PayfastProperties(
					"",
					"merchant-key",
					"phrase",
					true,
					"http://localhost:3000/order/confirmed",
					"http://localhost:3000/checkout",
					"http://localhost:8080/v1/payfast/itn");
			return new PayfastPaymentProvider(unconfigured, new PayfastSignature());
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
	}
}