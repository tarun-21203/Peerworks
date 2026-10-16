package ca.dal.peerwork.exception;

import ca.dal.peerwork.exception.ProfileExceptions.ProfileAlreadyExistsException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileIncompleteException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileNotFoundException;
import ca.dal.peerwork.exception.ProfileExceptions.UnknownTagException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Maps profile exceptions to {@link ApiError}. Ordered first so the catch-all
 * in {@link GlobalExceptionHandler} does not swallow them; kept separate to
 * avoid merge conflicts in the shared handler.
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ProfileExceptionHandler {

    @ExceptionHandler(ProfileNotFoundException.class)
    public ResponseEntity<ApiError> notFound(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.NOT_FOUND, ex, request);
    }

    @ExceptionHandler(ProfileAlreadyExistsException.class)
    public ResponseEntity<ApiError> conflict(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex, request);
    }

    @ExceptionHandler(ProfileIncompleteException.class)
    public ResponseEntity<ApiError> forbidden(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.FORBIDDEN, ex, request);
    }

    @ExceptionHandler(UnknownTagException.class)
    public ResponseEntity<ApiError> badRequest(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, ex, request);
    }

    private ResponseEntity<ApiError> error(
            HttpStatus status, RuntimeException ex, HttpServletRequest request) {
        return ResponseEntity.status(status)
                .body(
                        ApiError.of(
                                status.value(),
                                status.getReasonPhrase(),
                                ex.getMessage(),
                                request.getRequestURI()));
    }
}
