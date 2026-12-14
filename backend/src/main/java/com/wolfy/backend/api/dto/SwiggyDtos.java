package com.wolfy.backend.api.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.wolfy.backend.domain.SwiggyConnectionStatus;
import com.wolfy.backend.swiggy.SwiggyMcpClient.DiscoveredMcpTool;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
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
            String mode,
            boolean staticClientConfigured,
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

    public record CreateAddressRequest(
            @NotBlank(message = "Full address is required")
            String fullAddress,
            @NotBlank(message = "Address line is required")
            String addressLine,
            @NotNull(message = "addressLine2 is required (can be empty string)")
            String addressLine2,
            String locality,
            @NotBlank(message = "City is required")
            String city,
            @NotBlank(message = "Postal code is required")
            String postalCode,
            Double latitude,
            Double longitude,
            @NotBlank(message = "Address category is required")
            @Pattern(regexp = "HOME|WORK|OFFICE|FRIENDS_AND_FAMILY|OTHER", message = "Invalid address category")
            String addressCategory,
            String addressTag,
            @NotBlank(message = "Account holder name is required")
            String userName,
            @NotBlank(message = "10-digit phone number is required")
            @Pattern(regexp = "^[0-9]{10}$", message = "Provide a 10-digit mobile number without country code")
            String userPhone,
            String receiverName,
            @Pattern(regexp = "^$|^[0-9]{10}$", message = "Receiver phone must be 10 digits")
            String receiverPhone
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

    public record RevalidateCartRequest(
            @NotBlank(message = "Address ID is required")
            String addressId,
            String restaurantName,
            BigDecimal expectedToPay,
            Integer expectedItemCount
    ) {
    }

    public record CartRevalidationResponse(
            boolean validForCheckout,
            boolean cartExpiredOrEmpty,
            boolean priceChanged,
            boolean itemCountChanged,
            boolean hasUnavailableItems,
            String modifierIssue,
            List<String> unavailableItemNames,
            BigDecimal itemTotal,
            BigDecimal deliveryCharge,
            BigDecimal taxesAndCharges,
            BigDecimal couponDiscount,
            BigDecimal toPay,
            int itemCount,
            JsonNode cart,
            JsonNode paymentOptions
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

    public record CheckPaymentStatusRequest(
            @NotBlank(message = "paasId is required")
            String paasId,
            String orderId,
            String addressId,
            String cartId,
            Double lat,
            Double lng
    ) {
    }

    public record ConfirmOrderRequest(
            @NotBlank(message = "orderId is required")
            String orderId,
            @NotBlank(message = "addressId is required")
            String addressId,
            String cartId,
            Double lat,
            Double lng
    ) {
    }
}
