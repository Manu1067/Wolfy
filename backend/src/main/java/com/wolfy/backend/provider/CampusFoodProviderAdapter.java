package com.wolfy.backend.provider;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodItemSpec;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodVendorView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.domain.CampusFoodProviderMode;
import com.wolfy.backend.domain.College;
import java.util.List;
import java.util.Optional;

/**
 * Provider-independent abstraction for campus food catalog and menu lookup.
 * Separates Wolfy's campus slot ordering domain from external food providers.
 */
public interface CampusFoodProviderAdapter {

    CampusFoodProviderMode providerMode();

    boolean isMockProvider();

    String providerDisclaimer();

    List<CampusFoodVendorView> listVendors(College college, String searchQuery, String categoryFilter);

    CampusVendorMenuView getVendorMenu(College college, String vendorId);

    Optional<CampusFoodItemSpec> findCatalogItem(College college, String vendorId, String itemId);
}
