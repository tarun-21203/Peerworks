package ca.dal.peerwork.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;

import jakarta.mail.Address;
import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessagePreparator;

@ExtendWith(MockitoExtension.class)
class EmailServiceTest {

    private static final String LINK = "http://localhost:5173/verify-email?token=abc-123";

    @Mock JavaMailSender mailSender;

    @Test
    void verificationEmailHasSubjectRecipientAndLinkInBothBodies() throws Exception {
        EmailService service = new EmailService(mailSender, "PeerWork <noreply@dal.ca>", 2);

        service.sendVerificationEmail("student@dal.ca", "Sam <Lee>", LINK);

        MimeMessage message = captureSent();
        assertEquals(EmailService.VERIFICATION_SUBJECT, message.getSubject());
        Address[] to = message.getAllRecipients();
        assertEquals("student@dal.ca", to[0].toString());

        List<String> bodies = new ArrayList<>();
        collectBodies(message, bodies);
        String text = bodies.stream().filter(b -> !b.contains("<html>")).findFirst().orElseThrow();
        String html = bodies.stream().filter(b -> b.contains("<html>")).findFirst().orElseThrow();
        assertTrue(text.contains(LINK));
        assertTrue(text.contains("expires in 2 minutes"));
        assertTrue(html.contains("expires in 2 minutes"));
        assertTrue(html.contains("href=\"" + LINK + "\""));
        assertTrue(html.contains("Sam &lt;Lee&gt;"), "name must be HTML-escaped");
    }

    @Test
    void passwordResetEmailCarriesResetLink() throws Exception {
        EmailService service = new EmailService(mailSender, "PeerWork <noreply@dal.ca>", 2);
        String resetLink = "http://localhost:5173/reset-password?token=xyz";

        service.sendPasswordResetEmail("student@dal.ca", "Sam", resetLink);

        MimeMessage message = captureSent();
        assertEquals(EmailService.PASSWORD_RESET_SUBJECT, message.getSubject());
        List<String> bodies = new ArrayList<>();
        collectBodies(message, bodies);
        assertTrue(bodies.stream().allMatch(b -> b.contains(resetLink)));
    }

    private MimeMessage captureSent() throws Exception {
        ArgumentCaptor<MimeMessagePreparator> captor =
                ArgumentCaptor.forClass(MimeMessagePreparator.class);
        verify(mailSender).send(captor.capture());
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        captor.getValue().prepare(message);
        message.saveChanges();
        return message;
    }

    private static void collectBodies(Part part, List<String> out) throws Exception {
        Object content = part.getContent();
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart child = multipart.getBodyPart(i);
                collectBodies(child, out);
            }
        } else if (content instanceof String s) {
            out.add(s);
        }
    }
}
