package com.wolfy.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.wolfy.backend.api.dto.SwiggyDtos.ApplyCouponRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.PlaceOrderRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.SearchMenuRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.SearchRestaurantsRequest;
import com.wolfy.backend.api.dto.SwiggyDtos.UpdateCartRequest;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.swiggy.SwiggyMcpClient;
import com.wolfy.backend.swiggy.SwiggyMcpException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Reusable service invoking only documented Swiggy Food MCP tools (https://mcp.swiggy.com/food)
 * using per-user delegated OAuth tokens. Kept strictly separate from Wolfy's scheduled campus delivery logic.
 */
@Service
public class SwiggyFoodService {

    private final SwiggyConnectionService connectionService;
    private final SwiggyMcpClient mcpClient;

    public SwiggyFoodService(SwiggyConnectionService connectionService, SwiggyMcpClient mcpClient) {
        this.connectionService = connectionService;
        this.mcpClient = mcpClient;
    }

    public JsonNode getAddresses(WolfyPrincipal principal, Integer page, String selectedAddressId) {
        Map<String, Object> args = new LinkedHashMap<>();
        if (page != null) args.put("page", page);
        if (selectedAddressId != null && !selectedAddressId.isBlank()) args.put("selectedAddressId", selectedAddressId);
        return invokeTool(principal, "get_addresses", args, false);
    }

    public JsonNode searchRestaurants(WolfyPrincipal principal, SearchRestaurantsRequest request) {
        validateLocation(request.addressId(), request.latitude(), request.longitude());
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("query", request.query().trim());
        putLocation(args, request.addressId(), request.latitude(), request.longitude());
        if (request.offset() != null) args.put("offset", request.offset());
        if (request.filters() != null && !request.filters().isEmpty()) args.put("filters", request.filters());
        if (request.sortKey() != null && !request.sortKey().isBlank()) args.put("sortKey", request.sortKey());
        return invokeTool(principal, "search_restaurants", args, false);
    }

    public JsonNode getRestaurantMenu(
            WolfyPrincipal principal,
            String restaurantId,
            String addressId,
            Double latitude,
            Double longitude,
            Integer page,
            Integer pageSize) {
        validateLocation(addressId, latitude, longitude);
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("restaurantId", restaurantId);
        putLocation(args, addressId, latitude, longitude);
        if (page != null) args.put("page", page);
        if (pageSize != null) args.put("pageSize", pageSize);
        return invokeTool(principal, "get_restaurant_menu", args, false);
    }

    public JsonNode searchMenu(WolfyPrincipal principal, SearchMenuRequest request) {
        validateLocation(request.addressId(), request.latitude(), request.longitude());
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("query", request.query().trim());
        putLocation(args, request.addressId(), request.latitude(), request.longitude());
        if (request.restaurantIdOfAddedItem() != null && !request.restaurantIdOfAddedItem().isBlank()) {
            args.put("restaurantIdOfAddedItem", request.restaurantIdOfAddedItem());
        }
        if (request.vegFilter() != null) args.put("vegFilter", request.vegFilter());
        if (request.offset() != null) args.put("offset", request.offset());
        return invokeTool(principal, "search_menu", args, false);
    }

    public JsonNode getCart(WolfyPrincipal principal, String addressId, String restaurantName) {
        if (addressId == null || addressId.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ADDRESS_ID_REQUIRED", "addressId is required for get_food_cart");
        }
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("addressId", addressId);
        if (restaurantName != null && !restaurantName.isBlank()) args.put("restaurantName", restaurantName);
        return invokeTool(principal, "get_food_cart", args, false);
    }

    public JsonNode updateCart(WolfyPrincipal principal, UpdateCartRequest request) {
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("restaurantId", request.restaurantId());
        args.put("cartItems", request.cartItems());
        putLocation(args, request.addressId(), request.latitude(), request.longitude());
        if (request.restaurantName() != null && !request.restaurantName().isBlank()) {
            args.put("restaurantName", request.restaurantName());
        }
        if (request.cutleryOptIn() != null) args.put("cutleryOptIn", request.cutleryOptIn());
        return invokeTool(principal, "update_food_cart", args, true);
    }

    public JsonNode flushCart(WolfyPrincipal principal) {
        return invokeTool(principal, "flush_food_cart", Map.of(), true);
    }

    public JsonNode fetchCoupons(WolfyPrincipal principal, String restaurantId, String addressId) {
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("restaurantId", restaurantId);
        args.put("addressId", addressId);
        return invokeTool(principal, "fetch_food_coupons", args, false);
    }

    public JsonNode applyCoupon(WolfyPrincipal principal, ApplyCouponRequest request) {
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("couponCode", request.couponCode());
        args.put("addressId", request.addressId());
        return invokeTool(principal, "apply_food_coupon", args, true);
    }

    public JsonNode getPaymentOptions(WolfyPrincipal principal, String addressId) {
        Map<String, Object> args = new LinkedHashMap<>();
        if (addressId != null && !addressId.isBlank()) args.put("addressId", addressId);
        return invokeTool(principal, "get_payment_options", args, false);
    }

    public JsonNode placeOrder(WolfyPrincipal principal, PlaceOrderRequest request) {
        if (!Boolean.TRUE.equals(request.userConfirmed())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORDER_CONFIRMATION_REQUIRED",
                    "Explicit user confirmation is required before placing a Swiggy order");
        }
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("addressId", request.addressId());
        if (request.paymentMethod() != null && !request.paymentMethod().isBlank()) {
            args.put("paymentMethod", request.paymentMethod());
        }
        if (request.intentApp() != null && !request.intentApp().isBlank()) {
            args.put("intentApp", request.intentApp());
        }
        if (request.generateUPIQR() != null) args.put("generateUPIQR", request.generateUPIQR());
        if (request.noteToRestaurant() != null && !request.noteToRestaurant().isBlank()) {
            args.put("noteToRestaurant", request.noteToRestaurant());
        }
        // Mutating order placement: never retried automatically on timeout/5xx/401 after dispatch.
        return invokeTool(principal, "place_food_order", args, true);
    }

    public JsonNode getOrders(WolfyPrincipal principal, String addressId, Boolean activeOnly) {
        Map<String, Object> args = new LinkedHashMap<>();
        if (addressId != null && !addressId.isBlank()) args.put("addressId", addressId);
        if (activeOnly != null) args.put("activeOnly", activeOnly);
        return invokeTool(principal, "get_food_orders", args, false);
    }

    public JsonNode trackOrder(WolfyPrincipal principal, String orderId) {
        Map<String, Object> args = new LinkedHashMap<>();
        if (orderId != null && !orderId.isBlank()) args.put("orderId", orderId);
        return invokeTool(principal, "track_food_order", args, false);
    }

    public JsonNode getOrderDetails(WolfyPrincipal principal, String orderId) {
        return invokeTool(principal, "get_food_order_details", Map.of("orderId", orderId), false);
    }

    public JsonNode getDeliveryStatus(WolfyPrincipal principal, String orderId) {
        return invokeTool(principal, "get_food_delivery_status", Map.of("orderId", orderId), false);
    }

    private JsonNode invokeTool(
            WolfyPrincipal principal,
            String toolName,
            Map<String, Object> arguments,
            boolean mutating) {

        String accessToken = connectionService.getValidAccessToken(principal.userId());
        try {
            JsonNode result = mcpClient.callTool(accessToken, toolName, arguments, mutating);
            connectionService.recordToolCallAudit(principal.userId(), toolName, "SUCCESS", "Invoked " + toolName);
            return result;
        } catch (SwiggyMcpException exception) {
            if ("SWIGGY_AUTH_EXPIRED".equals(exception.getErrorCode()) && !mutating) {
                String refreshedToken = connectionService.forceRefreshAccessToken(principal.userId());
                JsonNode retryResult = mcpClient.callTool(refreshedToken, toolName, arguments, false);
                connectionService.recordToolCallAudit(principal.userId(), toolName, "SUCCESS",
                        "Invoked " + toolName + " after token refresh");
                return retryResult;
            }
            connectionService.recordToolCallAudit(principal.userId(), toolName, "FAILED", exception.getErrorCode());
            throw exception;
        }
    }

    private void validateLocation(String addressId, Double latitude, Double longitude) {
        boolean hasAddress = addressId != null && !addressId.isBlank();
        boolean hasCoords = latitude != null && longitude != null;
        if (!hasAddress && !hasCoords) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "LOCATION_REQUIRED",
                    "Provide either addressId or both latitude and longitude");
        }
    }

    private void putLocation(Map<String, Object> args, String addressId, Double latitude, Double longitude) {
        if (addressId != null && !addressId.isBlank()) {
            args.put("addressId", addressId);
        } else if (latitude != null && longitude != null) {
            args.put("latitude", latitude);
            args.put("longitude", longitude);
        }
    }
}
