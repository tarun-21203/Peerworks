package ca.dal.peerwork.exception;

import java.time.Instant;
import java.util.List;

/**
 * Error body for a suspended account (US-46), returned on login and on any
 * request from a session that was suspended. {@code code} lets the frontend
 * tell it apart from other 403s, and {@code adminEmails} lists who to
 * contact.
 */
public record AccountSuspendedError(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        String code,
        List<String> adminEmails) {}
