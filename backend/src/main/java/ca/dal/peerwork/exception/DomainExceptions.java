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

    public static class ApplicationNotPendingException extends RuntimeException {
        public ApplicationNotPendingException(Long id) {
            super("Application is not pending and cannot be accepted: " + id);
        }
    }

    public static class ApplicationAcceptanceConflictException extends RuntimeException {
        public ApplicationAcceptanceConflictException(Long postingId) {
            super("This posting already has an accepted applicant: " + postingId);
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
