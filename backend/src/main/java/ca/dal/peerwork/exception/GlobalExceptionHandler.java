package ca.dal.peerwork.exception;

import ca.dal.peerwork.exception.DomainExceptions.EmailAlreadyRegisteredException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationAcceptanceConflictException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotAcceptedException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotPendingException;
import ca.dal.peerwork.exception.DomainExceptions.EmailNotVerifiedException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidCredentialsException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidPasswordResetTokenException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidVerificationTokenException;
import ca.dal.peerwork.exception.DomainExceptions.NoHeldPaymentException;
import ca.dal.peerwork.exception.DomainExceptions.PaymentDeclinedException;
import ca.dal.peerwork.exception.DomainExceptions.PaymentNotAllowedException;
import ca.dal.peerwork.exception.DomainExceptions.PayoutDetailsNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.PayoutDetailsRequiredException;
import ca.dal.peerwork.exception.DomainExceptions.DuplicateReviewException;
import ca.dal.peerwork.exception.DomainExceptions.ProjectNotCompletedException;
import ca.dal.peerwork.exception.DomainExceptions.ReviewNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ReviewNotAllowedException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        String message =
                ex.getBindingResult().getFieldErrors().stream()
                        .map(e -> e.getField() + ": " + e.getDefaultMessage())
                        .collect(Collectors.joining("; "));
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult()
                .getFieldErrors()
                .forEach(e -> fieldErrors.putIfAbsent(e.getField(), e.getDefaultMessage()));
        HttpStatus status = HttpStatus.BAD_REQUEST;
        return ResponseEntity.status(status)
                .body(
                        ApiError.of(
                                status.value(),
                                status.getReasonPhrase(),
                                message,
                                request.getRequestURI(),
                                fieldErrors));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiError> handleConstraintViolation(
            ConstraintViolationException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    @ExceptionHandler(EmailAlreadyRegisteredException.class)
    public ResponseEntity<ApiError> handleConflict(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ApiError> handleUnauthorized(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.UNAUTHORIZED, ex.getMessage(), request);
    }

    @ExceptionHandler(EmailNotVerifiedException.class)
    public ResponseEntity<ApiError> handleForbidden(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.FORBIDDEN, ex.getMessage(), request);
    }

    @ExceptionHandler({
        DomainExceptions.PostingNotFoundException.class,
        DomainExceptions.UserNotFoundException.class,
        ReviewNotFoundException.class,
        PayoutDetailsNotFoundException.class
    })
    public ResponseEntity<ApiError> handleNotFound(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(ApplicationNotFoundException.class)
    public ResponseEntity<ApiError> handleApplicationNotFound(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler(DomainExceptions.AlreadyAppliedException.class)
    public ResponseEntity<ApiError> handleAlreadyApplied(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler({
        ApplicationAcceptanceConflictException.class,
        ApplicationNotPendingException.class,
        ApplicationNotAcceptedException.class,
        NoHeldPaymentException.class,
        PayoutDetailsRequiredException.class,
        ProjectNotCompletedException.class,
        DuplicateReviewException.class
    })
    public ResponseEntity<ApiError> handleApplicationAcceptanceConflict(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler(PaymentDeclinedException.class)
    public ResponseEntity<ApiError> handlePaymentDeclined(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.PAYMENT_REQUIRED, ex.getMessage(), request);
    }

    @ExceptionHandler({
        DomainExceptions.CannotApplyToOwnPostingException.class,
        DomainExceptions.PostingNotOpenException.class,
        DomainExceptions.PostingNotEditableException.class,
        DomainExceptions.ConversationReadOnlyException.class
    })
    public ResponseEntity<ApiError> handleDomainBadRequest(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    @ExceptionHandler({
        DomainExceptions.UnauthorizedPostingAccessException.class,
        DomainExceptions.ConversationAccessDeniedException.class,
        ReviewNotAllowedException.class,
        PaymentNotAllowedException.class
    })
    public ResponseEntity<ApiError> handleUnauthorizedPosting(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.FORBIDDEN, ex.getMessage(), request);
    }

    /** US-32: bookings and the project they belong to. */
    @ExceptionHandler(DomainExceptions.ProjectAccessDeniedException.class)
    public ResponseEntity<ApiError> handleProjectAccessDenied(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.FORBIDDEN, ex.getMessage(), request);
    }

    @ExceptionHandler({
        DomainExceptions.BookingNotFoundException.class,
        DomainExceptions.MilestoneNotFoundException.class,
        DomainExceptions.DisputeNotFoundException.class
    })
    public ResponseEntity<ApiError> handleProjectNotFound(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    @ExceptionHandler({DomainExceptions.BookingConflictException.class, DomainExceptions.MilestoneConflictException.class, DomainExceptions.DisputeConflictException.class})
    public ResponseEntity<ApiError> handleProjectConflict(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler({DomainExceptions.BookingNeedsAcceptedApplicationException.class, DomainExceptions.BookingNotConfirmedException.class})
    public ResponseEntity<ApiError> handleProjectBadRequest(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidVerificationTokenException.class)
    public ResponseEntity<ApiError> handleBadRequest(RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    @ExceptionHandler(InvalidPasswordResetTokenException.class)
    public ResponseEntity<ApiError> handleBadResetToken(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    /** US-46 AC2: tell a suspended user which administrators to contact. */
    @ExceptionHandler(DomainExceptions.AccountSuspendedException.class)
    public ResponseEntity<AccountSuspendedError> handleAccountSuspended(
            DomainExceptions.AccountSuspendedException ex, HttpServletRequest request) {
        HttpStatus status = HttpStatus.FORBIDDEN;
        return ResponseEntity.status(status)
                .body(
                        new AccountSuspendedError(
                                Instant.now(),
                                status.value(),
                                status.getReasonPhrase(),
                                ex.getMessage(),
                                request.getRequestURI(),
                                DomainExceptions.AccountSuspendedException.CODE,
                                ex.getAdminEmails(),
                                ex.getReason()));
    }

    @ExceptionHandler(DomainExceptions.CannotSuspendAdminException.class)
    public ResponseEntity<ApiError> handleCannotSuspendAdmin(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.FORBIDDEN, ex.getMessage(), request);
    }

    @ExceptionHandler({
        DomainExceptions.UserAlreadySuspendedException.class,
        DomainExceptions.UserNotSuspendedException.class
    })
    public ResponseEntity<ApiError> handleSuspensionConflict(
            RuntimeException ex, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    /** A query or path value of the wrong type, e.g. matchInterests=maybe, is the caller's mistake. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, "Invalid value for '" + ex.getName() + "'.", request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Unhandled error on {}", request.getRequestURI(), ex);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong.", request);
    }

    private ResponseEntity<ApiError> error(
            HttpStatus status, String message, HttpServletRequest request) {
        return ResponseEntity.status(status)
                .body(
                        ApiError.of(
                                status.value(),
                                status.getReasonPhrase(),
                                message,
                                request.getRequestURI()));
    }
}
