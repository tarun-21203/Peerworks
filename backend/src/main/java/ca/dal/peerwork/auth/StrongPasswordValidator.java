package ca.dal.peerwork.auth;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import org.springframework.stereotype.Component;

/**
 * Password policy: at least 10 characters with an uppercase letter, a
 * lowercase letter, a digit, and a special character. BCrypt truncates at 72
 * bytes, so longer passwords are rejected outright.
 */
@Component
public class StrongPasswordValidator implements ConstraintValidator<StrongPassword, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isEmpty()) {
            return true; // @NotBlank reports empty values
        }
        if (value.length() < 10 || value.length() > 72) {
            return false;
        }
        boolean upper = false, lower = false, digit = false, special = false;
        for (char c : value.toCharArray()) {
            if (Character.isUpperCase(c)) {
                upper = true;
            } else if (Character.isLowerCase(c)) {
                lower = true;
            } else if (Character.isDigit(c)) {
                digit = true;
            } else {
                special = true;
            }
        }
        return upper && lower && digit && special;
    }
}
