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

    public static class InvalidPasswordResetTokenException extends RuntimeException {
        public InvalidPasswordResetTokenException(String message) {
            super(message);
        }
    }
}
