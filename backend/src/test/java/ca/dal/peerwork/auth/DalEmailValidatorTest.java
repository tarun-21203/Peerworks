package ca.dal.peerwork.auth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class DalEmailValidatorTest {

    private final DalEmailValidator validator = new DalEmailValidator("dal.ca");

    @Test
    void acceptsDalEmail() {
        assertTrue(validator.isValid("student@dal.ca", null));
    }

    @Test
    void acceptsUppercaseDalEmail() {
        assertTrue(validator.isValid("Student@DAL.CA", null));
    }

    @Test
    void rejectsNonDalEmail() {
        assertFalse(validator.isValid("student@gmail.com", null));
    }

    @Test
    void rejectsLookalikeDomains() {
        assertFalse(validator.isValid("student@dal.ca.evil.com", null));
        assertFalse(validator.isValid("student@notdal.ca", null));
        assertFalse(validator.isValid("student@mail.dal.ca", null));
    }

    @Test
    void rejectsMalformedAddresses() {
        assertFalse(validator.isValid("not-an-email", null));
        assertFalse(validator.isValid("student@", null));
        assertFalse(validator.isValid("@dal.ca", null));
    }

    @Test
    void blankValuesPassThroughForNotBlankToReport() {
        assertTrue(validator.isValid(null, null));
        assertTrue(validator.isValid("", null));
        assertTrue(validator.isValid("   ", null));
    }
}
