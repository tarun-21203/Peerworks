package ca.dal.peerwork.exception;

/** Profile and tag exceptions, mapped to HTTP by {@link ProfileExceptionHandler}. */
public final class ProfileExceptions {

    private ProfileExceptions() {}

    public static class ProfileNotFoundException extends RuntimeException {
        public ProfileNotFoundException() {
            super("You have not created a profile yet.");
        }
    }

    public static class ProfileAlreadyExistsException extends RuntimeException {
        public ProfileAlreadyExistsException() {
            super("You already have a profile. Edit it instead.");
        }
    }

    /** US-04 AC3: browsing, posting and applying need an active profile. */
    public static class ProfileIncompleteException extends RuntimeException {
        public ProfileIncompleteException() {
            super("Please complete your profile first.");
        }
    }

    public static class UnknownTagException extends RuntimeException {
        public UnknownTagException() {
            super("One or more selected tags do not exist.");
        }
    }
}
