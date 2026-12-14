package com.wolfy.backend.provider;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodItemSpec;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodVendorView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.config.SwiggyMcpProperties;
import com.wolfy.backend.domain.CampusFoodProviderMode;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.exception.ApiException;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Optional provider adapter boundary for Swiggy MCP.
 * Keeps Swiggy Food MCP isolated behind a configurable interface and never fabricates live listings
 * when Swiggy serviceability, partner approval, or live credentials are absent.
 */
@Component
public class SwiggyMcpCampusFoodProviderAdapter implements CampusFoodProviderAdapter {

    private final SwiggyMcpProperties properties;

    public SwiggyMcpCampusFoodProviderAdapter(SwiggyMcpProperties properties) {
        this.properties = properties;
    }

    @Override
    public CampusFoodProviderMode providerMode() {
        return CampusFoodProviderMode.SWIGGY_MCP;
    }

    @Override
    public boolean isMockProvider() {
        return false;
    }

    @Override
    public String providerDisclaimer() {
        return "Swiggy MCP Adapter is configured without live campus-level batch partner dispatch. "
                + "Individual Swiggy accounts may optionally connect via OAuth 2.1 in the External Provider panel.";
    }

    @Override
    public List<CampusFoodVendorView> listVendors(College college, String searchQuery, String categoryFilter) {
        if (!properties.isEnabled() || college.getServiceabilityStatus() != CollegeServiceabilityStatus.SERVICEABLE) {
            return List.of();
        }
        return List.of();
    }

    @Override
    public CampusVendorMenuView getVendorMenu(College college, String vendorId) {
        throw new ApiException(
                HttpStatus.PRECONDITION_REQUIRED,
                "SWIGGY_CAMPUS_ADAPTER_UNAVAILABLE",
                "Live Swiggy campus-level catalog dispatch is not enabled without verified Swiggy serviceability and partner credentials. Switch provider mode to MOCK_DEV or use the optional individual Swiggy OAuth connector.");
    }

    @Override
    public Optional<CampusFoodItemSpec> findCatalogItem(College college, String vendorId, String itemId) {
        return Optional.empty();
    }
}
