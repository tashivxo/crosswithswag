package za.co.crosswithswag.api.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import za.co.crosswithswag.api.domain.catalog.OrderLimits;

public record CheckoutRequest(
		@NotBlank @Size(max = 80) String name,
		@NotBlank @Email @Size(max = 254) String email,
		@Size(max = 32) String phone,
		@NotEmpty @Size(max = OrderLimits.MAX_LINES) @Valid List<CheckoutLineRequest> lines,
		@NotNull String shipMethod,
		@Size(max = 20) String paxiCode,
		@Size(max = 120) String paxiName,
		@Size(max = 240) String paxiAddress,
		@Size(max = 400) String addressText) {
}
