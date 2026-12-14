package com.wolfy.backend.provider;

import com.wolfy.backend.domain.CampusFoodProviderMode;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class CampusFoodProviderRegistry {

    private final Map<CampusFoodProviderMode, CampusFoodProviderAdapter> adapters =
            new EnumMap<>(CampusFoodProviderMode.class);

    public CampusFoodProviderRegistry(List<CampusFoodProviderAdapter> adapterList) {
        for (CampusFoodProviderAdapter adapter : adapterList) {
            adapters.put(adapter.providerMode(), adapter);
        }
    }

    public CampusFoodProviderAdapter resolve(CampusFoodProviderMode mode) {
        CampusFoodProviderAdapter adapter = adapters.get(mode);
        if (adapter != null) {
            return adapter;
        }
        return adapters.get(CampusFoodProviderMode.MOCK_DEV);
    }
}
