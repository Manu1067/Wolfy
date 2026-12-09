package com.wolfy.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "wolfy.auth")
public class AuthProperties {

    private final Jwt jwt = new Jwt();
    private final PlatformAdmin platformAdmin = new PlatformAdmin();
    private long verificationTokenTtlHours = 24;
    private long passwordResetTokenTtlMinutes = 30;
    private String frontendBaseUrl = "http://localhost:5173";

    public Jwt getJwt() {
        return jwt;
    }

    public PlatformAdmin getPlatformAdmin() {
        return platformAdmin;
    }

    public long getVerificationTokenTtlHours() {
        return verificationTokenTtlHours;
    }

    public void setVerificationTokenTtlHours(long verificationTokenTtlHours) {
        this.verificationTokenTtlHours = verificationTokenTtlHours;
    }

    public long getPasswordResetTokenTtlMinutes() {
        return passwordResetTokenTtlMinutes;
    }

    public void setPasswordResetTokenTtlMinutes(long passwordResetTokenTtlMinutes) {
        this.passwordResetTokenTtlMinutes = passwordResetTokenTtlMinutes;
    }

    public String getFrontendBaseUrl() {
        return frontendBaseUrl;
    }

    public void setFrontendBaseUrl(String frontendBaseUrl) {
        this.frontendBaseUrl = frontendBaseUrl;
    }

    public static class Jwt {
        private String secret = "";
        private String issuer = "wolfy-auth";
        private long accessTokenTtlMinutes = 15;
        private long refreshTokenTtlDays = 14;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public String getIssuer() {
            return issuer;
        }

        public void setIssuer(String issuer) {
            this.issuer = issuer;
        }

        public long getAccessTokenTtlMinutes() {
            return accessTokenTtlMinutes;
        }

        public void setAccessTokenTtlMinutes(long accessTokenTtlMinutes) {
            this.accessTokenTtlMinutes = accessTokenTtlMinutes;
        }

        public long getRefreshTokenTtlDays() {
            return refreshTokenTtlDays;
        }

        public void setRefreshTokenTtlDays(long refreshTokenTtlDays) {
            this.refreshTokenTtlDays = refreshTokenTtlDays;
        }
    }

    public static class PlatformAdmin {
        private String bootstrapEmail = "";
        private String bootstrapPassword = "";
        private String bootstrapName = "Wolfy Platform Admin";

        public String getBootstrapEmail() {
            return bootstrapEmail;
        }

        public void setBootstrapEmail(String bootstrapEmail) {
            this.bootstrapEmail = bootstrapEmail;
        }

        public String getBootstrapPassword() {
            return bootstrapPassword;
        }

        public void setBootstrapPassword(String bootstrapPassword) {
            this.bootstrapPassword = bootstrapPassword;
        }

        public String getBootstrapName() {
            return bootstrapName;
        }

        public void setBootstrapName(String bootstrapName) {
            this.bootstrapName = bootstrapName;
        }
    }
}
