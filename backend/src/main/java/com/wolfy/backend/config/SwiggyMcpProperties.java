package com.wolfy.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "wolfy.swiggy.mcp")
public class SwiggyMcpProperties {

    private boolean enabled = true;
    private String mode = "LIVE";
    private String authBaseUrl = "https://mcp.swiggy.com";
    private String foodEndpointUrl = "https://mcp.swiggy.com/food";
    private String clientId = "";
    private String redirectUri = "http://localhost:5173/?swiggy_callback=1";
    private String scope = "mcp:tools mcp:resources mcp:prompts";
    private String tokenEncryptionKey = "";
    private int connectTimeoutMs = 5000;
    private int readTimeoutMs = 15000;
    private int maxReadRetries = 2;

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public String getAuthBaseUrl() {
        return authBaseUrl;
    }

    public void setAuthBaseUrl(String authBaseUrl) {
        this.authBaseUrl = authBaseUrl;
    }

    public String getFoodEndpointUrl() {
        return foodEndpointUrl;
    }

    public void setFoodEndpointUrl(String foodEndpointUrl) {
        this.foodEndpointUrl = foodEndpointUrl;
    }

    public String getClientId() {
        return clientId;
    }

    public void setClientId(String clientId) {
        this.clientId = clientId;
    }

    public String getRedirectUri() {
        return redirectUri;
    }

    public void setRedirectUri(String redirectUri) {
        this.redirectUri = redirectUri;
    }

    public String getScope() {
        return scope;
    }

    public void setScope(String scope) {
        this.scope = scope;
    }

    public String getTokenEncryptionKey() {
        return tokenEncryptionKey;
    }

    public void setTokenEncryptionKey(String tokenEncryptionKey) {
        this.tokenEncryptionKey = tokenEncryptionKey;
    }

    public int getConnectTimeoutMs() {
        return connectTimeoutMs;
    }

    public void setConnectTimeoutMs(int connectTimeoutMs) {
        this.connectTimeoutMs = connectTimeoutMs;
    }

    public int getReadTimeoutMs() {
        return readTimeoutMs;
    }

    public void setReadTimeoutMs(int readTimeoutMs) {
        this.readTimeoutMs = readTimeoutMs;
    }

    public int getMaxReadRetries() {
        return maxReadRetries;
    }

    public void setMaxReadRetries(int maxReadRetries) {
        this.maxReadRetries = maxReadRetries;
    }
}
