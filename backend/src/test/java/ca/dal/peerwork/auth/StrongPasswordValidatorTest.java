package ca.dal.peerwork.auth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class StrongPasswordValidatorTest {

    private final StrongPasswordValidator validator = new StrongPasswordValidator();

    @Test
    void acceptsStrongPassword() {
        assertTrue(validator.isValid("Str0ng!Pass", null));
    }

    @Test
    void rejectsShortPassword() {
        assertFalse(validator.isValid("Sh0rt!1a", null));
    }

    @Test
    void rejectsMissingCharacterClasses() {
        assertFalse(validator.isValid("alllowercase1!", null)); // no upper
        assertFalse(validator.isValid("ALLUPPERCASE1!", null)); // no lower
        assertFalse(validator.isValid("NoDigitsHere!x", null)); // no digit
        assertFalse(validator.isValid("NoSpecial1234", null)); // no special
    }

    @Test
    void blankValuesPassThroughForNotBlankToReport() {
        assertTrue(validator.isValid(null, null));
        assertTrue(validator.isValid("", null));
    }
}
