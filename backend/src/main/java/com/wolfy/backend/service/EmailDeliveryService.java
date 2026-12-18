package com.wolfy.backend.service;

import com.wolfy.backend.config.AuthProperties;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(EmailDeliveryService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AuthProperties authProperties;
    private final String smtpHost;
    private final String fromAddress;

    public EmailDeliveryService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            AuthProperties authProperties,
            @Value("${spring.mail.host:}") String smtpHost,
            @Value("${wolfy.mail.from:no-reply@wolfy.local}") String fromAddress) {
        this.mailSenderProvider = mailSenderProvider;
        this.authProperties = authProperties;
        this.smtpHost = smtpHost;
        this.fromAddress = fromAddress;
    }

    public boolean isConfigured() {
        return smtpHost != null && !smtpHost.isBlank() && mailSenderProvider.getIfAvailable() != null;
    }

    public DeliveryOutcome sendVerificationEmail(String recipientEmail, String displayName, String rawToken) {
        String link = buildFrontendAuthLink("verify-email", rawToken);
        String subject = "Verify your WOLFY account email";
        String body = "Hi " + displayName + ",\n\n"
                + "Welcome to WOLFY. Verify your email address using the link below:\n"
                + link + "\n\n"
                + "Or enter this verification token in the WOLFY verification screen:\n"
                + rawToken + "\n\n"
                + "This link expires in " + authProperties.getVerificationTokenTtlHours() + " hours.\n";
        return dispatch(recipientEmail, subject, body);
    }

    public DeliveryOutcome sendPasswordResetEmail(String recipientEmail, String displayName, String rawToken) {
        String link = buildFrontendAuthLink("reset-password", rawToken);
        String subject = "Reset your WOLFY password";
        String body = "Hi " + displayName + ",\n\n"
                + "We received a request to reset your WOLFY password. Use the link below:\n"
                + link + "\n\n"
                + "Or enter this reset token in the WOLFY reset screen:\n"
                + rawToken + "\n\n"
                + "This link expires in " + authProperties.getPasswordResetTokenTtlMinutes() + " minutes.\n"
                + "If you did not request this, you can safely ignore this email.\n";
        return dispatch(recipientEmail, subject, body);
    }

    public DeliveryOutcome sendCollegeVerificationUpdateEmail(
            String recipientEmail,
            String adminName,
            String collegeName,
            CollegeOnboardingStatus status,
            String feedback) {
        String subject = "WOLFY College Registration Update: " + collegeName;
        StringBuilder body = new StringBuilder();
        body.append("Hi ").append(adminName != null && !adminName.isBlank() ? adminName : "Administrator").append(",\n\n");
        body.append("The Wolfy registration status for ").append(collegeName)
                .append(" has been updated to: ").append(status.name()).append(".\n");
        if (feedback != null && !feedback.isBlank()) {
            body.append("\nReviewer feedback:\n").append(feedback).append("\n");
        }
        body.append("\nNote: Wolfy college verification confirms institutional registration only and does not automatically enable Swiggy serviceability.\n");
        body.append("\nSign in to your Wolfy College Admin dashboard at: ").append(authProperties.getFrontendBaseUrl()).append("\n");
        return dispatch(recipientEmail, subject, body.toString());
    }

    private DeliveryOutcome dispatch(String recipientEmail, String subject, String body) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (smtpHost == null || smtpHost.isBlank() || sender == null) {
            log.info("SMTP is not configured (SMTP_HOST empty); skipping outbound email '{}' to {}", subject, recipientEmail);
            return new DeliveryOutcome(false, "SMTP_NOT_CONFIGURED");
        }
        try {
            jakarta.mail.internet.MimeMessage mime = sender.createMimeMessage();
            org.springframework.mail.javamail.MimeMessageHelper helper =
                    new org.springframework.mail.javamail.MimeMessageHelper(mime, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(recipientEmail);
            helper.setSubject(subject);
            helper.setText(body, WolfyEmailHtml.render(subject, body));
            sender.send(mime);
            return new DeliveryOutcome(true, "SENT");
        } catch (MailException | jakarta.mail.MessagingException exception) {
            log.error("Failed sending email '{}' to {}", subject, recipientEmail, exception);
            return new DeliveryOutcome(true, "DELIVERY_FAILED");
        }
    }

    private String buildFrontendAuthLink(String mode, String rawToken) {
        String base = authProperties.getFrontendBaseUrl();
        if (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + "/?auth=" + URLEncoder.encode(mode, StandardCharsets.UTF_8)
                + "&token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
    }

    public record DeliveryOutcome(boolean configured, String status) {
    }
}
