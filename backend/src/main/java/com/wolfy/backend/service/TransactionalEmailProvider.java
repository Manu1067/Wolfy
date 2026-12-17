package com.wolfy.backend.service;

/**
 * Provider abstraction for transactional Wolfy emails (Gmail SMTP default; extensible for Resend/SES/etc.).
 * Returning ACCEPTED means the mail relay accepted the SMTP submission — not final inbox delivery guarantee.
 */
public interface TransactionalEmailProvider {

    enum EmailDispatchStatus {
        NOT_CONFIGURED,
        SMTP_ACCEPTED,
        FAILED
    }

    record EmailDispatchResult(
            boolean configured,
            EmailDispatchStatus status,
            String providerName,
            String errorDetail
    ) {
    }

    boolean isConfigured();

    String providerName();

    EmailDispatchResult sendTextEmail(String recipientEmail, String subject, String bodyText);
}
