package za.co.crosswithswag.api.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import za.co.crosswithswag.api.domain.catalog.OrderLimits;

public record CheckoutLineRequest(
		@NotBlank String sku,
		@NotBlank String size,
		@Min(1) @Max(OrderLimits.MAX_LINE_QTY) int qty) {
}
