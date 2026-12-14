package com.wolfy.backend;

import static org.hamcrest.Matchers.contains;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.swiggy.SwiggyMcpClient;
import com.wolfy.backend.swiggy.SwiggyMcpClient.DiscoveredMcpTool;
import com.wolfy.backend.swiggy.SwiggyMcpException;
import com.wolfy.backend.swiggy.SwiggyOAuthClient;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.OAuthServerMetadata;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.SwiggyTokenPair;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Integration tests covering Phase 4 individual food ordering flows over Wolfy's Swiggy MCP bridge:
 * restaurant discovery, menus, cart revalidation, coupons, address creation, checkout confirmation,
 * UPI payment polling + confirm_order, order details/tracking, and live-vs-stub separation.
 */
@SpringBootTest
@AutoConfigureMockMvc
class SwiggyFoodOrderingTests {

    private static final UUID IIIT_TRICHY_ID = UUID.fromString("11111111-1111-4111-8111-111111111101");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private SwiggyOAuthClient oauthClient;

    @MockitoBean
    private SwiggyMcpClient mcpClient;

    @BeforeEach
    void setUpOAuthStubs() {
        when(oauthClient.generateCodeVerifier()).thenReturn("phase4-pkce-verifier");
        when(oauthClient.computeS256Challenge(anyString())).thenReturn("phase4-pkce-challenge");
        when(oauthClient.generateStateToken()).thenAnswer(inv -> "state-" + UUID.randomUUID());
        when(oauthClient.fetchAuthorizationServerMetadata()).thenReturn(new OAuthServerMetadata(
                "https://mcp-test.swiggy.local/auth/authorize",
                "https://mcp-test.swiggy.local/auth/token",
                "https://mcp-test.swiggy.local/auth/register",
                "https://mcp-test.swiggy.local/auth/logout"
        ));
        when(oauthClient.buildAuthorizationUrl(anyString(), anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenAnswer(inv -> inv.getArgument(0) + "?state=" + inv.getArgument(4));
    }

    @Test
    void connectionStatusExposesModeWithoutPretendingLiveOAuthApproval() throws Exception {
        User student = createActiveStudent("p4.mode." + UUID.randomUUID() + "@iiitt.ac.in");
        String jwt = login(student.getEmail());

        mockMvc.perform(get("/api/v1/swiggy/connection").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("LIVE"))
                .andExpect(jsonPath("$.status").value("DISCONNECTED"))
                .andExpect(jsonPath("$.staticClientConfigured").value(true));
    }

    @Test
    void restaurantDiscoveryAndMenuHandleFiltersEmptyAndRateLimitErrors() throws Exception {
        User student = createActiveStudent("p4.disc." + UUID.randomUUID() + "@iiitt.ac.in");
        String jwt = connectStudentToSwiggy(student, "token-disc");

        JsonNode searchPayload = objectMapper.readTree("""
                {
                  "restaurants": [
                    {
                      "id": "rest-101",
                      "name": "Campus Spice Kitchen",
                      "cuisines": ["North Indian", "Biryani"],
                      "avgRating": 4.4,
                      "totalRatings": 1200,
                      "costForTwo": "₹350 for two",
                      "deliveryTimeRange": "30-35 mins",
                      "availabilityStatus": "OPEN",
                      "imageUrl": "https://media.example.invalid/spice.jpg"
                    }
                  ],
                  "sorts": [{"key": "DELIVERY_TIME", "title": "Delivery Time"}],
                  "availableFilters": ["Veg", "Rating 4.0+"],
                  "nextOffset": 15
                }
                """);
        when(mcpClient.callTool(eq("token-disc"), eq("search_restaurants"), anyMap(), eq(false)))
                .thenReturn(searchPayload);

        mockMvc.perform(post("/api/v1/swiggy/food/restaurants/search")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "query", "biryani",
                                "addressId", "addr-1",
                                "filters", List.of("Veg"),
                                "sortKey", "DELIVERY_TIME",
                                "offset", 0
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.restaurants[0].id").value("rest-101"))
                .andExpect(jsonPath("$.restaurants[0].name").value("Campus Spice Kitchen"))
                .andExpect(jsonPath("$.nextOffset").value(15));

        JsonNode menuPayload = objectMapper.readTree("""
                {
                  "restaurant": {"id": "rest-101", "name": "Campus Spice Kitchen"},
                  "categories": [
                    {
                      "name": "Recommended",
                      "items": [
                        {"id": "item-1", "name": "Veg Dum Biryani", "price": 220, "inStock": 1, "isVeg": true},
                        {"id": "item-2", "name": "Sold Out Halwa", "price": 110, "inStock": 0, "isVeg": true}
                      ]
                    }
                  ]
                }
                """);
        when(mcpClient.callTool(eq("token-disc"), eq("get_restaurant_menu"), anyMap(), eq(false)))
                .thenReturn(menuPayload);

        mockMvc.perform(get("/api/v1/swiggy/food/restaurants/rest-101/menu")
                        .param("addressId", "addr-1")
                        .param("page", "1")
                        .param("pageSize", "20")
                        .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].items[1].inStock").value(0));

        when(mcpClient.callTool(eq("token-disc"), eq("search_menu"), anyMap(), eq(false)))
                .thenThrow(new SwiggyMcpException(HttpStatus.TOO_MANY_REQUESTS, "SWIGGY_RATE_LIMITED",
                        "Rate limit reached on Swiggy Food MCP", null, null, null));

        mockMvc.perform(post("/api/v1/swiggy/food/menu/search")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "query", "dosa",
                                "addressId", "addr-1",
                                "restaurantIdOfAddedItem", "rest-101",
                                "vegFilter", 1
                        ))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error").value("SWIGGY_RATE_LIMITED"));
    }

    @Test
    void cartRevalidationDetectsPriceMismatchUnavailableItemsAndExpiredCart() throws Exception {
        User student = createActiveStudent("p4.cart." + UUID.randomUUID() + "@iiitt.ac.in");
        String jwt = connectStudentToSwiggy(student, "token-cart");

        // 1. Valid cart with server-computed price differing from client expectation -> priceChanged = true
        JsonNode validCart = objectMapper.readTree("""
                {
                  "data": {
                    "cart_id": "cart-900",
                    "item_count": 2,
                    "items": [
                      {"menu_item_id": "item-1", "name": "Veg Dum Biryani", "quantity": 2, "in_stock": true}
                    ],
                    "pricing": {
                      "item_total": 440.00,
                      "delivery_charge": 35.00,
                      "taxes_and_charges": 28.00,
                      "to_pay": 453.00
                    },
                    "offers": {
                      "coupon_applied": "WOLFY50",
                      "coupon_discount": 50.00
                    }
                  }
                }
                """);
        JsonNode paymentOptions = objectMapper.readTree("""
                {"methods": [{"method": "Cash"}, {"method": "UPI"}]}
                """);
        when(mcpClient.callTool(eq("token-cart"), eq("get_food_cart"), anyMap(), eq(false))).thenReturn(validCart);
        when(mcpClient.callTool(eq("token-cart"), eq("get_payment_options"), anyMap(), eq(false))).thenReturn(paymentOptions);

        mockMvc.perform(post("/api/v1/swiggy/food/cart/revalidate")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "addressId", "addr-1",
                                "restaurantName", "Campus Spice Kitchen",
                                "expectedToPay", 400.00,
                                "expectedItemCount", 2
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.validForCheckout").value(true))
                .andExpect(jsonPath("$.priceChanged").value(true))
                .andExpect(jsonPath("$.itemCountChanged").value(false))
                .andExpect(jsonPath("$.toPay").value(453.00))
                .andExpect(jsonPath("$.couponDiscount").value(50.00));

        // 2. Unavailable item & modifier issue -> blocked from checkout
        JsonNode badCart = objectMapper.readTree("""
                {
                  "data": {
                    "cart_id": "cart-901",
                    "item_count": 1,
                    "modifier_issue": "Required variant missing",
                    "items": [
                      {"menu_item_id": "item-2", "name": "Paneer Tikka", "quantity": 1, "in_stock": false}
                    ],
                    "pricing": {"to_pay": 220.00}
                  }
                }
                """);
        when(mcpClient.callTool(eq("token-cart"), eq("get_food_cart"), anyMap(), eq(false))).thenReturn(badCart);

        mockMvc.perform(post("/api/v1/swiggy/food/cart/revalidate")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("addressId", "addr-1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.validForCheckout").value(false))
                .andExpect(jsonPath("$.hasUnavailableItems").value(true))
                .andExpect(jsonPath("$.unavailableItemNames", contains("Paneer Tikka")))
                .andExpect(jsonPath("$.modifierIssue").value("Required variant missing"));

        // 3. Expired / empty cart
        JsonNode emptyCart = objectMapper.readTree("""
                {"data": {"items": [], "pricing": {}}}
                """);
        when(mcpClient.callTool(eq("token-cart"), eq("get_food_cart"), anyMap(), eq(false))).thenReturn(emptyCart);

        mockMvc.perform(post("/api/v1/swiggy/food/cart/revalidate")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("addressId", "addr-1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.validForCheckout").value(false))
                .andExpect(jsonPath("$.cartExpiredOrEmpty").value(true));
    }

    @Test
    void checkoutRequiresConfirmationNeverRetriesMutationsAndSupportsUpiConfirmAndOrderDetails() throws Exception {
        User student = createActiveStudent("p4.order." + UUID.randomUUID() + "@iiitt.ac.in");
        String jwt = connectStudentToSwiggy(student, "token-order");

        // 1. Address creation validation + MCP dispatch
        when(mcpClient.callTool(eq("token-order"), eq("create_address"), anyMap(), eq(true)))
                .thenReturn(objectMapper.readTree("{\"address\": {\"id\": \"addr-new\"}}"));

        mockMvc.perform(post("/api/v1/swiggy/food/addresses")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullAddress", "Hostel Block A, IIIT Trichy",
                                "addressLine", "Hostel Block A",
                                "addressLine2", "Sethurapatti",
                                "city", "Tiruchirappalli",
                                "postalCode", "620012",
                                "addressCategory", "OTHER",
                                "addressTag", "Campus Hostel",
                                "userName", "Wolfy Student",
                                "userPhone", "9876543210"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.address.id").value("addr-new"));

        // 2. Unconfirmed order attempt must be rejected BEFORE touching Swiggy MCP
        mockMvc.perform(post("/api/v1/swiggy/food/orders")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "addressId", "addr-new",
                                "paymentMethod", "Cash",
                                "userConfirmed", false
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("ORDER_CONFIRMATION_REQUIRED"));
        verify(mcpClient, never()).callTool(anyString(), eq("place_food_order"), anyMap(), eq(true));

        // 3. Confirmed UPI order -> returns PENDING_PAYMENT (never claims order confirmed prematurely)
        JsonNode pendingUpi = objectMapper.readTree("""
                {
                  "status": "PENDING_PAYMENT",
                  "normalizedStatus": "pending",
                  "orderId": "ord-777",
                  "paasId": "paas-555",
                  "cartId": "cart-900",
                  "upiIntentUrl": "upi://pay?pa=swiggy@icici",
                  "pollingIntervalInMs": 3000,
                  "maxTimeToPollForInMs": 120000
                }
                """);
        when(mcpClient.callTool(eq("token-order"), eq("place_food_order"), anyMap(), eq(true)))
                .thenReturn(pendingUpi);

        mockMvc.perform(post("/api/v1/swiggy/food/orders")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "addressId", "addr-new",
                                "paymentMethod", "UPI",
                                "generateUPIQR", true,
                                "userConfirmed", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.orderId").value("ord-777"));
        verify(mcpClient, times(1)).callTool(eq("token-order"), eq("place_food_order"), anyMap(), eq(true));

        // 4. Payment status poll + confirm_order
        when(mcpClient.callTool(eq("token-order"), eq("check_payment_status"), anyMap(), eq(true)))
                .thenReturn(objectMapper.readTree("""
                        {"normalizedStatus": "success", "isTerminalSuccess": true, "confirmed": false}
                        """));
        when(mcpClient.callTool(eq("token-order"), eq("confirm_order"), anyMap(), eq(true)))
                .thenReturn(objectMapper.readTree("""
                        {"status": "CONFIRMED", "orderId": "ord-777"}
                        """));

        mockMvc.perform(post("/api/v1/swiggy/food/payments/status")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "paasId", "paas-555",
                                "orderId", "ord-777",
                                "addressId", "addr-new",
                                "cartId", "cart-900"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isTerminalSuccess").value(true));

        mockMvc.perform(post("/api/v1/swiggy/food/orders/confirm")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderId", "ord-777",
                                "addressId", "addr-new",
                                "cartId", "cart-900"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        // 5. Order details & flush cart
        when(mcpClient.callTool(eq("token-order"), eq("get_food_order_details"), anyMap(), eq(false)))
                .thenReturn(objectMapper.readTree("""
                        {"order": {"order_id": "ord-777", "is_cancellable": false, "order_status": "confirmed"}}
                        """));
        mockMvc.perform(get("/api/v1/swiggy/food/orders/ord-777").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order.is_cancellable").value(false));

        when(mcpClient.callTool(eq("token-order"), eq("flush_food_cart"), anyMap(), eq(true)))
                .thenReturn(objectMapper.readTree("{\"cleared\": true}"));
        mockMvc.perform(delete("/api/v1/swiggy/food/cart").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cleared").value(true));
    }

    private User createActiveStudent(String email) {
        College college = collegeRepository.findById(IIIT_TRICHY_ID).orElseThrow();
        User user = new User();
        user.setEmail(email);
        user.setDisplayName("Wolfy Student");
        user.setRole(UserRole.STUDENT);
        user.setCollege(college);
        user.setPasswordHash(passwordEncoder.encode("WolfySecure123!"));
        user.setPhoneNumber("+91 9876543210");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        user.setStudentIdCode("STU-" + UUID.randomUUID().toString().substring(0, 6));
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfySecure123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String connectStudentToSwiggy(User student, String accessToken) throws Exception {
        String jwt = login(student.getEmail());
        MvcResult initRes = mockMvc.perform(post("/api/v1/swiggy/connect/initiate")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("consentAccepted", true))))
                .andExpect(status().isOk())
                .andReturn();
        String state = objectMapper.readTree(initRes.getResponse().getContentAsString()).get("state").asText();

        when(oauthClient.exchangeAuthorizationCode(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new SwiggyTokenPair(accessToken, "refresh-" + accessToken, 3600L, "mcp:tools"));
        when(mcpClient.initializeAndListTools(accessToken))
                .thenReturn(List.of(
                        new DiscoveredMcpTool("search_restaurants", "Search restaurants"),
                        new DiscoveredMcpTool("get_restaurant_menu", "Get menu"),
                        new DiscoveredMcpTool("update_food_cart", "Update cart"),
                        new DiscoveredMcpTool("get_food_cart", "Get cart"),
                        new DiscoveredMcpTool("place_food_order", "Place order")
                ));

        mockMvc.perform(post("/api/v1/swiggy/connect/callback")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", "auth-code", "state", state))))
                .andExpect(status().isOk());

        return jwt;
    }
}
