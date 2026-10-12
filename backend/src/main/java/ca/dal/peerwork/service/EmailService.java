package ca.dal.peerwork.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends system-generated emails (verification, notifications). Only the
 * backend talks to SMTP; the frontend never does.
 */
@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final long verificationTtlHours;

    public EmailService(
            JavaMailSender mailSender,
            @Value("${peerwork.mail.from:PeerWork <noreply@dal.ca>}") String fromAddress,
            @Value("${peerwork.auth.verification-token-ttl-hours:24}") long verificationTtlHours) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.verificationTtlHours = verificationTtlHours;
    }

    public void sendVerificationEmail(String to, String name, String verificationLink) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(to);
        message.setSubject("Verify your PeerWork email");
        message.setText(
                "Hi "
                        + name
                        + ",\n\n"
                        + "Thanks for signing up for PeerWork. Please verify your Dal email by opening"
                        + " this link:\n"
                        + verificationLink
                        + "\n\n"
                        + "This link expires in "
                        + verificationTtlHours
                        + " hours. If you didn't create a PeerWork account, you can ignore this email.\n\n"
                        + "— The PeerWork team");
        mailSender.send(message);
    }
}
