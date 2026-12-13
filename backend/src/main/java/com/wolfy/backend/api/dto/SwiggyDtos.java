package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.SwiggyConnectionStatus;
import com.wolfy.backend.swiggy.SwiggyMcpClient.DiscoveredMcpTool;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class SwiggyDtos {

    private SwiggyDtos() {
    }

    public record InitiateConnectionRequest(
            @NotNull(message = "Explicit consent acceptance is required")
            Boolean consentAccepted
    ) {
    }

    public record InitiateConnectionResponse(
            String authorizationUrl,
            String state,
            Instant expiresAt,
            String redirectUri,
            String scope
    ) {
    }

    public record OAuthCallbackRequest(
            @NotBlank(message = "Authorization code is required")
            String code,

            @NotBlank(message = "OAuth state is required")
            String state
    ) {
    }

    public record SwiggyConnectionStatusView(
            SwiggyConnectionStatus status,
            boolean enabled,
            String foodEndpointUrl,
            String redirectUri,
            String grantedScope,
            Instant accessTokenExpiresAt,
            Instant connectedAt,
            Instant lastRefreshedAt,
            Instant lastToolSyncAt,
            Instant disconnectedAt,
            String lastErrorCode,
            String lastErrorMessage,
            List<DiscoveredMcpTool> discoveredTools
    ) {
    }

    public record SearchRestaurantsRequest(
            @NotBlank(message = "Search query is required")
            @Size(max = 120, message = "Query is too long")
            String query,
            String addressId,
            Double latitude,
            Double longitude,
            Integer offset,
            List<String> filters,
            String sortKey
    ) {
    }

    public record SearchMenuRequest(
            @NotBlank(message = "Search query is required")
            @Size(max = 120, message = "Query is too long")
            String query,
            String addressId,
            Double latitude,
            Double longitude,
            String restaurantIdOfAddedItem,
            Integer vegFilter,
            Integer offset
    ) {
    }

    public record UpdateCartRequest(
            @NotBlank(message = "Restaurant ID is required")
            String restaurantId,
            @NotNull(message = "cartItems array is required")
            List<Map<String, Object>> cartItems,
            String addressId,
            Double latitude,
            Double longitude,
            String restaurantName,
            Boolean cutleryOptIn
    ) {
    }

    public record ApplyCouponRequest(
            @NotBlank(message = "Coupon code is required")
            String couponCode,
            @NotBlank(message = "Address ID is required")
            String addressId
    ) {
    }

    public record PlaceOrderRequest(
            @NotBlank(message = "Address ID is required")
            String addressId,
            String paymentMethod,
            String intentApp,
            Boolean generateUPIQR,
            String noteToRestaurant,
            @NotNull(message = "Explicit user confirmation is required before placing a Swiggy order")
            Boolean userConfirmed
    ) {
    }
}
