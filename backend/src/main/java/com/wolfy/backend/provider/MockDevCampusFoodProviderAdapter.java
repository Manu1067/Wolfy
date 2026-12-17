package com.wolfy.backend.provider;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodItemSpec;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodVendorView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.domain.CampusFoodProviderMode;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.exception.ApiException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Development food catalog provider serving clearly labelled MOCK_DEV sample menus and pricing.
 * Never represents live Swiggy availability, partner approval, or live restaurant prices.
 */
@Component
public class MockDevCampusFoodProviderAdapter implements CampusFoodProviderAdapter {

    private static final String DISCLAIMER =
            "MOCK_DEV Catalog: Sample campus food vendors, dishes, and ₹ prices for development testing. "
                    + "Not live Swiggy restaurant availability or verified partner pricing.";

    private static final List<CampusFoodVendorView> MOCK_VENDORS = List.of(
            new CampusFoodVendorView(
                    "mock-spice-courtyard",
                    "Spice Courtyard Kitchen [MOCK]",
                    List.of("Biryani", "North Indian", "Healthy"),
                    "Scheduled Campus Slot Batch",
                    "MOCK_DEV",
                    true,
                    true
            ),
            new CampusFoodVendorView(
                    "mock-dakshin-tiffins",
                    "Dakshin Campus Tiffins [MOCK]",
                    List.of("South Indian", "Beverages", "Snacks"),
                    "Scheduled Campus Slot Batch",
                    "MOCK_DEV",
                    true,
                    true
            ),
            new CampusFoodVendorView(
                    "mock-night-owl-wok",
                    "Night Owl Burgers & Wok [MOCK]",
                    List.of("Burgers", "Chinese", "Snacks"),
                    "Scheduled & Off-Slot Eligible",
                    "MOCK_DEV",
                    true,
                    true
            )
    );

    private static final Map<String, List<CampusFoodItemSpec>> MOCK_MENUS = Map.of(
            "mock-spice-courtyard", List.of(
                    item("msc-1", "mock-spice-courtyard", "Biryani", "Hyderabadi Veg Dum Biryani [MOCK]",
                            "Basmati rice layered with spiced paneer & roasted veggies, served with raita.",
                            "180.00", true, true),
                    item("msc-2", "mock-spice-courtyard", "Biryani", "Classic Chicken Dum Biryani [MOCK]",
                            "Slow-cooked spiced chicken dum biryani with salan.",
                            "220.00", false, true),
                    item("msc-3", "mock-spice-courtyard", "Healthy", "Millet Rajma Protein Bowl [MOCK]",
                            "High-protein campus meal bowl with foxtail millet and salad.",
                            "145.00", true, true),
                    item("msc-4", "mock-spice-courtyard", "Beverages", "Mint Chaas (Temporarily Sold Out) [MOCK]",
                            "Sample unavailable item for out-of-stock handling verification.",
                            "45.00", true, false),
                    item("msc-5", "mock-spice-courtyard", "Biryani", "Royal Campus Combo Box [MOCK]",
                            "Family-sized paneer & veg biryani platter for campus groups.",
                            "499.00", true, true),
                    item("msc-6", "mock-spice-courtyard", "Biryani", "Campus Feast Box (Serves 4) [MOCK]",
                            "Large biryani & kebab feast box clearly labelled as sample MOCK_DEV data.",
                            "500.00", false, true),
                    item("msc-7", "mock-spice-courtyard", "Snacks", "Roasted Garlic Dip Add-on [MOCK]",
                            "Single roasted garlic dip cup add-on.",
                            "1.00", true, true)
            ),
            "mock-dakshin-tiffins", List.of(
                    item("mdt-1", "mock-dakshin-tiffins", "South Indian", "Ghee Podi Masala Dosa [MOCK]",
                            "Crisp roasted dosa with gun-powder spice blend, sambar, and coconut chutney.",
                            "95.00", true, true),
                    item("mdt-2", "mock-dakshin-tiffins", "South Indian", "Mini Idli Sambar Dip (6 pcs) [MOCK]",
                            "Steamed button idlis soaked in hot tiffin sambar.",
                            "80.00", true, true),
                    item("mdt-3", "mock-dakshin-tiffins", "Beverages", "Madras Filter Coffee Flask [MOCK]",
                            "Traditional brass-filtered chicory decoction coffee.",
                            "55.00", true, true),
                    item("mdt-4", "mock-dakshin-tiffins", "Snacks", "Punugulu & Ginger Chutney [MOCK]",
                            "Evening crisp lentil dumplings with spicy tomato ginger chutney.",
                            "70.00", true, true)
            ),
            "mock-night-owl-wok", List.of(
                    item("mnow-1", "mock-night-owl-wok", "Burgers", "Crispy Paneer Herb Burger [MOCK]",
                            "Toasted brioche bun with herb paneer patty and mint slaw.",
                            "135.00", true, true),
                    item("mnow-2", "mock-night-owl-wok", "Chinese", "Veg Hakka Noodles & Manchurian [MOCK]",
                            "Wok-tossed noodles paired with veg manchurian balls in garlic gravy.",
                            "160.00", true, true),
                    item("mnow-3", "mock-night-owl-wok", "Snacks", "Peri Peri Fries Box [MOCK]",
                            "Seasoned skin-on fries for evening campus pickup.",
                            "90.00", true, true)
            )
    );

    private static CampusFoodItemSpec item(
            String id,
            String vendorId,
            String category,
            String name,
            String description,
            String price,
            boolean veg,
            boolean inStock) {
        return new CampusFoodItemSpec(
                id,
                vendorId,
                category,
                name,
                description,
                new BigDecimal(price),
                veg,
                inStock,
                true
        );
    }

    @Override
    public CampusFoodProviderMode providerMode() {
        return CampusFoodProviderMode.MOCK_DEV;
    }

    @Override
    public boolean isMockProvider() {
        return true;
    }

    @Override
    public String providerDisclaimer() {
        return DISCLAIMER;
    }

    @Override
    public List<CampusFoodVendorView> listVendors(College college, String searchQuery, String categoryFilter) {
        String q = searchQuery == null ? "" : searchQuery.trim().toLowerCase(Locale.ROOT);
        String cat = categoryFilter == null || categoryFilter.isBlank() || "All".equalsIgnoreCase(categoryFilter.trim())
                ? ""
                : categoryFilter.trim().toLowerCase(Locale.ROOT);

        return MOCK_VENDORS.stream()
                .filter(v -> q.isEmpty()
                        || v.name().toLowerCase(Locale.ROOT).contains(q)
                        || v.cuisines().stream().anyMatch(c -> c.toLowerCase(Locale.ROOT).contains(q)))
                .filter(v -> cat.isEmpty()
                        || v.cuisines().stream().anyMatch(c -> c.toLowerCase(Locale.ROOT).equals(cat)))
                .toList();
    }

    @Override
    public CampusVendorMenuView getVendorMenu(College college, String vendorId) {
        CampusFoodVendorView vendor = MOCK_VENDORS.stream()
                .filter(v -> v.id().equals(vendorId))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VENDOR_NOT_FOUND",
                        "Campus food vendor was not found in MOCK_DEV catalog"));
        List<CampusFoodItemSpec> items = MOCK_MENUS.getOrDefault(vendorId, List.of());
        return new CampusVendorMenuView(vendor, DISCLAIMER, items);
    }

    @Override
    public Optional<CampusFoodItemSpec> findCatalogItem(College college, String vendorId, String itemId) {
        return MOCK_MENUS.getOrDefault(vendorId, List.of())
                .stream()
                .filter(item -> item.id().equals(itemId))
                .findFirst();
    }
}
