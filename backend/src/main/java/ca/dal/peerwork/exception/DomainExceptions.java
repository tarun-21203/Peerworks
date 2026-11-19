package ca.dal.peerwork.exception;

/** Application exceptions mapped to HTTP statuses by {@link GlobalExceptionHandler}. */
public final class DomainExceptions {

    private DomainExceptions() {}

    public static class EmailAlreadyRegisteredException extends RuntimeException {
        public EmailAlreadyRegisteredException(String email) {
            super("An account is already registered for " + email + ".");
        }
    }

    public static class InvalidCredentialsException extends RuntimeException {
        public InvalidCredentialsException() {
            super("Invalid email or password.");
        }
    }

    public static class EmailNotVerifiedException extends RuntimeException {
        public EmailNotVerifiedException() {
            super("Please verify your Dal email before logging in.");
        }
    }

    public static class InvalidVerificationTokenException extends RuntimeException {
        public InvalidVerificationTokenException(String message) {
            super(message);
        }
    }

    public static class PostingNotFoundException extends RuntimeException {
        public PostingNotFoundException(Long id) {
            super("Posting not found with id: " + id);
        }
    }

    public static class ApplicationNotFoundException extends RuntimeException {
        public ApplicationNotFoundException(Long id) {
            super("Application not found with id: " + id);
        }
    }

    public static class ApplicationNotAcceptedException extends RuntimeException {
        public ApplicationNotAcceptedException(Long id) {
            super("Application is not accepted with id: " + id);
        }
    }

    public static class ProjectNotCompletedException extends RuntimeException {
        public ProjectNotCompletedException() {
            super("The project must be completed before it can be reviewed.");
        }
    }

    public static class DuplicateReviewException extends RuntimeException {
        public DuplicateReviewException() {
            super("You have already reviewed this person for this project.");
        }
    }

    public static class ReviewNotAllowedException extends RuntimeException {
        public ReviewNotAllowedException() {
            super("Only the poster and accepted applicant can review this project.");
        }
    }

    public static class PaymentDeclinedException extends RuntimeException {
        public PaymentDeclinedException() {
            super("Payment declined.");
        }
    }

    public static class PaymentNotAllowedException extends RuntimeException {
        public PaymentNotAllowedException() {
            super("You are not allowed to pay for or view this payment.");
        }
    }

    /** US-41: a payment can only be released once it has been held. */
    public static class NoHeldPaymentException extends RuntimeException {
        public NoHeldPaymentException(Long id) {
            super("No held payment exists for application with id: " + id);
        }
    }

    /** US-40 AC2: a paid booking cannot be confirmed without payout details. */
    public static class PayoutDetailsRequiredException extends RuntimeException {
        public PayoutDetailsRequiredException() {
            super("Set up your payout details before confirming this booking.");
        }
    }

    /** US-40 AC3: the user has not set up payout details yet. */
    public static class PayoutDetailsNotFoundException extends RuntimeException {
        public PayoutDetailsNotFoundException() {
            super("You have not set up payout details yet.");
        }
    }

    public static class ApplicationNotPendingException extends RuntimeException {
        public ApplicationNotPendingException(Long id) {
            super("Application is not pending with id: " + id);
        }
    }

    public static class ApplicationAcceptanceConflictException extends RuntimeException {
        public ApplicationAcceptanceConflictException(Long postingId) {
            super("An application has already been accepted for posting with id: " + postingId);
        }
    }

    public static class UserNotFoundException extends RuntimeException {
        public UserNotFoundException(Long id) {
            super("User not found with id: " + id);
        }
    }

    public static class CannotApplyToOwnPostingException extends RuntimeException {
        public CannotApplyToOwnPostingException() {
            super("You cannot apply to your own posting.");
        }
    }

    public static class AlreadyAppliedException extends RuntimeException {
        public AlreadyAppliedException() {
            super("You have already applied to this posting.");
        }
    }

    public static class PostingNotOpenException extends RuntimeException {
        public PostingNotOpenException() {
            super("This posting is no longer open for applications.");
        }
    }

    public static class PostingNotEditableException extends RuntimeException {
        public PostingNotEditableException() {
            super("Only open postings can be edited.");
        }
    }

    public static class ConversationAccessDeniedException extends RuntimeException {
        public ConversationAccessDeniedException() {
            super("Only the poster and the applicant can see this conversation.");
        }
    }

    public static class ConversationReadOnlyException extends RuntimeException {
        public ConversationReadOnlyException() {
            super("This conversation is read-only.");
        }
    }

    public static class UnauthorizedPostingAccessException extends RuntimeException {
        public UnauthorizedPostingAccessException() {
            super("You are not authorized to perform this action on the posting.");
        }
    }

    public static class InvalidPasswordResetTokenException extends RuntimeException {
        public InvalidPasswordResetTokenException(String message) {
            super(message);
        }
    }
}
