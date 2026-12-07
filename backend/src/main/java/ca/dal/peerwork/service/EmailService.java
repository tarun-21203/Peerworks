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
        String expiry = verificationExpiryText();
        String text = verificationText(name, verificationLink, expiry);
        String html = verificationHtml(name, verificationLink, expiry);
        send(to, VERIFICATION_SUBJECT, text, html);
    }

    public void sendPasswordResetEmail(String to, String name, String resetLink) {
        String note = "This link expires in 1 hour and can only be used once. If you didn't request";
        note += " this, you can safely ignore this email — your password stays unchanged.";
        String text = passwordResetText(name, resetLink, note);
        String html = passwordResetHtml(name, resetLink, note);
        send(to, PASSWORD_RESET_SUBJECT, text, html);
    }

    private String verificationExpiryText() {
        String unit = verificationTtlMinutes == 1 ? " minute" : " minutes";
        String expiry = "This link expires in " + verificationTtlMinutes + unit;
        expiry += " and only the most recent link works. If it has expired, request a";
        expiry += " new one from the verification page.";
        return expiry;
    }

    /** The opening line of every email; the caller escapes the name for HTML. */
    private static String greeting(String name) {
        return "Hi " + name + ",";
    }

    private String verificationText(String name, String verificationLink, String expiry) {
        String text = greeting(name) + "\n\n";
        text += "Welcome to PeerWork, the job board for Dalhousie students. To finish";
        text += " creating your account, please confirm your Dal email address by opening";
        text += " this link:\n\n";
        text += verificationLink;
        text += "\n\n";
        text += expiry;
        text += " If you didn't create a PeerWork account, you can ignore this email.\n\n";
        text += "— The PeerWork team";
        return text;
    }

    private String verificationHtml(String name, String verificationLink, String expiry) {
        String greeting = greeting(escape(name));
        String intro = "Welcome to PeerWork, the job board for Dalhousie students. To finish";
        intro += " creating your account, please confirm your Dal email address.";
        String footnote = expiry + " If you didn't create a PeerWork account, you can ignore this email.";
        return layout(greeting, intro, "Verify my email", verificationLink, footnote);
    }

    private String passwordResetText(String name, String resetLink, String note) {
        String text = greeting(name) + "\n\n";
        text += "We received a request to reset your PeerWork password. Open this link";
        text += " to choose a new one:\n\n";
        text += resetLink;
        text += "\n\n";
        text += note;
        text += "\n\n";
        text += "— The PeerWork team";
        return text;
    }

    private String passwordResetHtml(String name, String resetLink, String note) {
        String greeting = greeting(escape(name));
        String intro = "We received a request to reset your PeerWork password. Use the button";
        intro += " below to choose a new one.";
        return layout(greeting, intro, "Reset my password", resetLink, note);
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
        StringBuilder html = new StringBuilder();
        html.append("<!doctype html><html><body style=\"margin:0;padding:24px;background:#F5F5F0;");
        html.append("font-family:Arial,Helvetica,sans-serif;color:#111827;\">");
        html.append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\">");
        html.append("<tr><td align=\"center\">");
        html.append("<table role=\"presentation\" width=\"560\" cellpadding=\"0\" cellspacing=\"0\"");
        html.append(" style=\"max-width:560px;background:#FFFFFF;border-radius:12px;padding:32px;\">");
        html.append("<tr><td>");
        html.append("<p style=\"margin:0 0 24px;font-size:22px;font-weight:bold;color:#1F3A2B;\">");
        html.append("PeerWork</p>");
        html.append("<p style=\"margin:0 0 12px;font-size:16px;\">").append(greeting).append("</p>");
        html.append("<p style=\"margin:0 0 24px;font-size:16px;line-height:1.5;\">")
                .append(intro)
                .append("</p>");
        html.append("<p style=\"margin:0 0 24px;\"><a href=\"").append(safeLink).append("\"");
        html.append(" style=\"display:inline-block;background:#1F3A2B;color:#FFFFFF;");
        html.append("text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px;\">");
        html.append(buttonLabel).append("</a></p>");
        html.append("<p style=\"margin:0 0 8px;font-size:14px;color:#6B7280;\">");
        html.append("If the button doesn't work, copy this link into your browser:</p>");
        html.append("<p style=\"margin:0 0 24px;font-size:14px;word-break:break-all;\">");
        html.append("<a href=\"").append(safeLink).append("\" style=\"color:#1F3A2B;\">");
        html.append(safeLink).append("</a></p>");
        html.append("<p style=\"margin:0 0 24px;font-size:14px;color:#6B7280;line-height:1.5;\">");
        html.append(escape(footnote)).append("</p>");
        html.append("<p style=\"margin:0;font-size:14px;\">— The PeerWork team</p>");
        html.append("</td></tr></table></td></tr></table></body></html>");
        return html.toString();
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value);
    }
}
