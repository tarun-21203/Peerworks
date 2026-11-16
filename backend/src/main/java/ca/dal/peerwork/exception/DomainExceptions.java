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

    /** US-32: only the poster and their accepted applicant can act on a project. */
    public static class ProjectAccessDeniedException extends RuntimeException {
        public ProjectAccessDeniedException() {
            super("Only the poster and the accepted applicant can do this on the project.");
        }
    }

    public static class BookingNeedsAcceptedApplicationException extends RuntimeException {
        public BookingNeedsAcceptedApplicationException() {
            super("A booking can only be sent to the applicant you accepted.");
        }
    }

    public static class BookingNotFoundException extends RuntimeException {
        public BookingNotFoundException(Long id) {
            super("Booking not found with id: " + id);
        }
    }

    public static class BookingConflictException extends RuntimeException {
        public BookingConflictException(String message) {
            super(message);
        }
    }

    /** US-33: milestones are set once the booking is confirmed. */
    public static class BookingNotConfirmedException extends RuntimeException {
        public BookingNotConfirmedException() {
            super("Milestones can be added once the booking is confirmed.");
        }
    }

    public static class MilestoneNotFoundException extends RuntimeException {
        public MilestoneNotFoundException(Long id) {
            super("Milestone not found with id: " + id);
        }
    }

    public static class MilestoneConflictException extends RuntimeException {
        public MilestoneConflictException(String message) {
            super(message);
        }
    }

    public static class InvalidPasswordResetTokenException extends RuntimeException {
        public InvalidPasswordResetTokenException(String message) {
            super(message);
        }
    }
}
