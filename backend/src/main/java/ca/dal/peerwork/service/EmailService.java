package ca.dal.peerwork.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.mail.javamail.MimeMessagePreparator;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

/**
 * Sends system-generated emails (verification, notifications). Only the
 * backend talks to SMTP; the frontend never does. Each email carries an HTML
 * body with a button plus a plain-text fallback for clients that block HTML.
 */
@Service
public class EmailService {

    static final String VERIFICATION_SUBJECT = "Verify your PeerWork account";
    static final String PASSWORD_RESET_SUBJECT = "Reset your PeerWork password";

    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final long verificationTtlMinutes;

    public EmailService(
            JavaMailSender mailSender,
            @Value("${peerwork.mail.from:PeerWork <noreply@dal.ca>}") String fromAddress,
            @Value("${peerwork.auth.verification-token-ttl-minutes:2}") long verificationTtlMinutes) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.verificationTtlMinutes = verificationTtlMinutes;
    }

    public void sendVerificationEmail(String to, String name, String verificationLink) {
        String expiry =
                "This link expires in "
                        + verificationTtlMinutes
                        + (verificationTtlMinutes == 1 ? " minute" : " minutes")
                        + " and only the most recent link works. If it has expired, request a"
                        + " new one from the verification page.";
        String text =
                "Hi "
                        + name
                        + ",\n\n"
                        + "Welcome to PeerWork, the job board for Dalhousie students. To finish"
                        + " creating your account, please confirm your Dal email address by opening"
                        + " this link:\n\n"
                        + verificationLink
                        + "\n\n"
                        + expiry
                        + " If you didn't create a PeerWork account, you can ignore this email.\n\n"
                        + "— The PeerWork team";
        String html =
                layout(
                        "Hi " + escape(name) + ",",
                        "Welcome to PeerWork, the job board for Dalhousie students. To finish"
                                + " creating your account, please confirm your Dal email address.",
                        "Verify my email",
                        verificationLink,
                        expiry + " If you didn't create a PeerWork account, you can ignore this email.");
        send(to, VERIFICATION_SUBJECT, text, html);
    }

    public void sendPasswordResetEmail(String to, String name, String resetLink) {
        String note =
                "This link expires in 1 hour and can only be used once. If you didn't request"
                        + " this, you can safely ignore this email — your password stays unchanged.";
        String text =
                "Hi "
                        + name
                        + ",\n\n"
                        + "We received a request to reset your PeerWork password. Open this link"
                        + " to choose a new one:\n\n"
                        + resetLink
                        + "\n\n"
                        + note
                        + "\n\n"
                        + "— The PeerWork team";
        String html =
                layout(
                        "Hi " + escape(name) + ",",
                        "We received a request to reset your PeerWork password. Use the button"
                                + " below to choose a new one.",
                        "Reset my password",
                        resetLink,
                        note);
        send(to, PASSWORD_RESET_SUBJECT, text, html);
    }

    private void send(String to, String subject, String text, String html) {
        MimeMessagePreparator preparator =
                mimeMessage -> {
                    MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
                    helper.setFrom(fromAddress);
                    helper.setTo(to);
                    helper.setSubject(subject);
                    helper.setText(text, html);
                };
        mailSender.send(preparator);
    }

    /** Inline styles only: most email clients strip style blocks. */
    private static String layout(
            String greeting, String intro, String buttonLabel, String link, String footnote) {
        String safeLink = escape(link);
        return "<!doctype html><html><body style=\"margin:0;padding:24px;background:#F5F5F0;"
                + "font-family:Arial,Helvetica,sans-serif;color:#111827;\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">"
                + "<tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"560\" cellpadding=\"0\" cellspacing=\"0\""
                + " style=\"max-width:560px;background:#FFFFFF;border-radius:12px;padding:32px;\">"
                + "<tr><td>"
                + "<p style=\"margin:0 0 24px;font-size:22px;font-weight:bold;color:#1F3A2B;\">"
                + "PeerWork</p>"
                + "<p style=\"margin:0 0 12px;font-size:16px;\">" + greeting + "</p>"
                + "<p style=\"margin:0 0 24px;font-size:16px;line-height:1.5;\">" + intro + "</p>"
                + "<p style=\"margin:0 0 24px;\"><a href=\"" + safeLink + "\""
                + " style=\"display:inline-block;background:#1F3A2B;color:#FFFFFF;"
                + "text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px;\">"
                + buttonLabel + "</a></p>"
                + "<p style=\"margin:0 0 8px;font-size:14px;color:#6B7280;\">"
                + "If the button doesn't work, copy this link into your browser:</p>"
                + "<p style=\"margin:0 0 24px;font-size:14px;word-break:break-all;\">"
                + "<a href=\"" + safeLink + "\" style=\"color:#1F3A2B;\">" + safeLink + "</a></p>"
                + "<p style=\"margin:0 0 24px;font-size:14px;color:#6B7280;line-height:1.5;\">"
                + escape(footnote) + "</p>"
                + "<p style=\"margin:0;font-size:14px;\">— The PeerWork team</p>"
                + "</td></tr></table></td></tr></table></body></html>";
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value);
    }
}
