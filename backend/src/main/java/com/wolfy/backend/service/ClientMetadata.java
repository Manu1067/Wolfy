package com.wolfy.backend.service;

import jakarta.servlet.http.HttpServletRequest;

public record ClientMetadata(
        String ipAddress,
        String userAgent,
        String deviceLabel
) {
    public static ClientMetadata fromRequest(HttpServletRequest request, String explicitDeviceLabel) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        String ip = (forwardedFor != null && !forwardedFor.isBlank())
                ? forwardedFor.split(",")[0].trim()
                : request.getRemoteAddr();
        String userAgent = truncate(request.getHeader("User-Agent"), 255);
        String headerDevice = request.getHeader("X-Device-Label");
        String label = (explicitDeviceLabel != null && !explicitDeviceLabel.isBlank())
                ? truncate(explicitDeviceLabel.trim(), 160)
                : (headerDevice != null && !headerDevice.isBlank()
                        ? truncate(headerDevice.trim(), 160)
                        : deriveDeviceLabel(userAgent));
        return new ClientMetadata(truncate(ip, 64), userAgent, label);
    }

    private static String deriveDeviceLabel(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return "Web Session";
        }
        String lower = userAgent.toLowerCase();
        String browser = lower.contains("edg") ? "Edge"
                : lower.contains("chrome") ? "Chrome"
                : lower.contains("firefox") ? "Firefox"
                : lower.contains("safari") ? "Safari"
                : "API Client";
        String os = lower.contains("windows") ? "Windows"
                : lower.contains("mac") ? "macOS"
                : lower.contains("android") ? "Android"
                : lower.contains("iphone") || lower.contains("ipad") ? "iOS"
                : lower.contains("linux") ? "Linux"
                : "Device";
        return browser + " on " + os;
    }

    private static String truncate(String value, int maxLen) {
        if (value == null) {
            return null;
        }
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}
