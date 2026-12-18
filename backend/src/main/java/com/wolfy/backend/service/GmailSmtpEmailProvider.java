package com.wolfy.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Gmail / standard Spring Mail SMTP implementation reading SMTP_HOST, SMTP_PORT,
 * SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM from backend environment variables.
 */
@Component
public class GmailSmtpEmailProvider implements TransactionalEmailProvider {

    private static final Logger log = LoggerFactory.getLogger(GmailSmtpEmailProvider.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String smtpHost;
    private final String fromAddress;

    public GmailSmtpEmailProvider(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.host:}") String smtpHost,
            @Value("${wolfy.mail.from:no-reply@wolfy.local}") String fromAddress) {
        this.mailSenderProvider = mailSenderProvider;
        this.smtpHost = smtpHost;
        this.fromAddress = fromAddress;
    }

    @Override
    public boolean isConfigured() {
        return smtpHost != null && !smtpHost.isBlank() && mailSenderProvider.getIfAvailable() != null;
    }

    @Override
    public String providerName() {
        if (!isConfigured()) {
            return "NONE";
        }
        return smtpHost.toLowerCase().contains("gmail") ? "GMAIL_SMTP" : "SMTP";
    }

    @Override
    public EmailDispatchResult sendTextEmail(String recipientEmail, String subject, String bodyText) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (!isConfigured() || sender == null) {
            return new EmailDispatchResult(false, EmailDispatchStatus.NOT_CONFIGURED, "NONE", "SMTP_HOST not configured");
        }
        if (recipientEmail == null || recipientEmail.isBlank()) {
            return new EmailDispatchResult(true, EmailDispatchStatus.FAILED, providerName(), "Missing recipient email");
        }
        try {
            jakarta.mail.internet.MimeMessage mime = sender.createMimeMessage();
            org.springframework.mail.javamail.MimeMessageHelper helper =
                    new org.springframework.mail.javamail.MimeMessageHelper(mime, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(recipientEmail);
            helper.setSubject(subject);
            helper.setText(bodyText, WolfyEmailHtml.render(subject, bodyText));
            sender.send(mime);
            // Only claims SMTP relay acceptance, never end-user inbox delivery
            return new EmailDispatchResult(true, EmailDispatchStatus.SMTP_ACCEPTED, providerName(), null);
        } catch (MailException | jakarta.mail.MessagingException ex) {
            log.warn("Transactional SMTP submission failed for subject '{}': {}", subject, ex.getClass().getSimpleName());
            String err = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            if (err.length() > 450) {
                err = err.substring(0, 450);
            }
            return new EmailDispatchResult(true, EmailDispatchStatus.FAILED, providerName(), err);
        }
    }
}
