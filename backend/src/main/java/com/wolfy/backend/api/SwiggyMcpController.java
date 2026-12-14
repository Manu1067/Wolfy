package com.wolfy.backend.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.wolfy.backend.api.dto.SwiggyDtos.ApplyCouponRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.CartRevalidationResponse;
import com.wolfy.backend.api.dto.SwiggyDtos.CheckPaymentStatusRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.ConfirmOrderRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.CreateAddressRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.InitiateConnectionRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.InitiateConnectionResponse;
import com.wolfy.backend.api.dto.SwiggyDtos.OAuthCallbackRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.PlaceOrderRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.RevalidateCartRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.SearchMenuRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.SearchRestaurantsRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.SwiggyConnectionStatusView;
import com.wolfy.backend.api.dto.SwiggyDtos.UpdateCartRequest;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.SwiggyConnectionService;
import com.wolfy.backend.service.SwiggyFoodService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/swiggy")
@PreAuthorize("hasRole('STUDENT')")
public class SwiggyMcpController {

    private final SwiggyConnectionService connectionService;
    private final SwiggyFoodService foodService;

    public SwiggyMcpController(SwiggyConnectionService connectionService, SwiggyFoodService foodService) {
        this.connectionService = connectionService;
        this.foodService = foodService;
    }

    @GetMapping("/connection")
    public SwiggyConnectionStatusView connectionStatus(@AuthenticationPrincipal WolfyPrincipal principal) {
        return connectionService.getConnectionStatus(principal);
    }

    @PostMapping("/connect/initiate")
    public InitiateConnectionResponse initiate(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody InitiateConnectionRequest request) {
        return connectionService.initiateConnection(principal, Boolean.TRUE.equals(request.consentAccepted()));
    }

    @PostMapping("/connect/callback")
    public SwiggyConnectionStatusView callback(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody OAuthCallbackRequest request) {
        return connectionService.completeOAuthCallback(principal, request.code(), request.state());
    }

    @PostMapping("/connect/refresh")
    public SwiggyConnectionStatusView refresh(@AuthenticationPrincipal WolfyPrincipal principal) {
        return connectionService.refreshConnection(principal);
    }

    @PostMapping("/disconnect")
    public SwiggyConnectionStatusView disconnect(@AuthenticationPrincipal WolfyPrincipal principal) {
        return connectionService.disconnect(principal);
    }

    @GetMapping("/food/addresses")
    public JsonNode addresses(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) String selectedAddressId) {
        return foodService.getAddresses(principal, page, selectedAddressId);
    }

    @PostMapping("/food/addresses")
    public JsonNode createAddress(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CreateAddressRequest request) {
        return foodService.createAddress(principal, request);
    }

    @PostMapping("/food/restaurants/search")
    public JsonNode searchRestaurants(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody SearchRestaurantsRequest request) {
        return foodService.searchRestaurants(principal, request);
    }

    @GetMapping("/food/restaurants/{restaurantId}/menu")
    public JsonNode restaurantMenu(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable String restaurantId,
            @RequestParam(required = false) String addressId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer pageSize) {
        return foodService.getRestaurantMenu(principal, restaurantId, addressId, latitude, longitude, page, pageSize);
    }

    @PostMapping("/food/menu/search")
    public JsonNode searchMenu(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody SearchMenuRequest request) {
        return foodService.searchMenu(principal, request);
    }

    @GetMapping("/food/cart")
    public JsonNode getCart(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam String addressId,
            @RequestParam(required = false) String restaurantName) {
        return foodService.getCart(principal, addressId, restaurantName);
    }

    @PostMapping("/food/cart")
    public JsonNode updateCart(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody UpdateCartRequest request) {
        return foodService.updateCart(principal, request);
    }

    @PostMapping("/food/cart/revalidate")
    public CartRevalidationResponse revalidateCart(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody RevalidateCartRequest request) {
        return foodService.revalidateCart(principal, request);
    }

    @DeleteMapping("/food/cart")
    public JsonNode flushCart(@AuthenticationPrincipal WolfyPrincipal principal) {
        return foodService.flushCart(principal);
    }

    @GetMapping("/food/coupons")
    public JsonNode fetchCoupons(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam String restaurantId,
            @RequestParam String addressId) {
        return foodService.fetchCoupons(principal, restaurantId, addressId);
    }

    @PostMapping("/food/coupons/apply")
    public JsonNode applyCoupon(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody ApplyCouponRequest request) {
        return foodService.applyCoupon(principal, request);
    }

    @GetMapping("/food/payment-options")
    public JsonNode paymentOptions(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) String addressId) {
        return foodService.getPaymentOptions(principal, addressId);
    }

    @PostMapping("/food/orders")
    public JsonNode placeOrder(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody PlaceOrderRequest request) {
        return foodService.placeOrder(principal, request);
    }

    @PostMapping("/food/payments/status")
    public JsonNode checkPaymentStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CheckPaymentStatusRequest request) {
        return foodService.checkPaymentStatus(principal, request);
    }

    @PostMapping("/food/orders/confirm")
    public JsonNode confirmOrder(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody ConfirmOrderRequest request) {
        return foodService.confirmOrder(principal, request);
    }

    @GetMapping("/food/orders")
    public JsonNode listOrders(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) String addressId,
            @RequestParam(required = false) Boolean activeOnly) {
        return foodService.getOrders(principal, addressId, activeOnly);
    }

    @GetMapping("/food/orders/{orderId}/track")
    public JsonNode trackOrder(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable String orderId) {
        return foodService.trackOrder(principal, orderId);
    }

    @GetMapping("/food/orders/{orderId}/delivery-status")
    public JsonNode deliveryStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable String orderId) {
        return foodService.getDeliveryStatus(principal, orderId);
    }

    @GetMapping("/food/orders/{orderId}")
    public JsonNode orderDetails(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable String orderId) {
        return foodService.getOrderDetails(principal, orderId);
    }
}
