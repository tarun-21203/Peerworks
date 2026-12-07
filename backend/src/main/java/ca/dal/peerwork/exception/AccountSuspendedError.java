package ca.dal.peerwork.exception;

import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;

/**
 * Error body for a suspended account (US-46), returned on login and on any
 * request from a session that was suspended. {@code code} lets the frontend
 * tell it apart from other 403s, {@code adminEmails} lists who to
 * contact, and {@code reason} is the administrator's reason for the
 * suspension.
 */
public record AccountSuspendedError(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        String code,
        List<String> adminEmails,
        String reason) {

    /** The 403 body for a suspended account, built the same way for login and for any later request. */
    public static AccountSuspendedError forbidden(
            String message, String path, List<String> adminEmails, String reason) {
        HttpStatus status = HttpStatus.FORBIDDEN;
        int value = status.value();
        String error = status.getReasonPhrase();
        String code = DomainExceptions.AccountSuspendedException.CODE;
        return new AccountSuspendedError(Instant.now(), value, error, message, path, code, adminEmails, reason);
    }
}
