package ca.dal.peerwork.auth;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Case-insensitive check that the address ends with the allowed Dal domain. */
@Component
public class DalEmailValidator implements ConstraintValidator<DalEmail, String> {

    private final Pattern pattern;

    public DalEmailValidator(
            @Value("${peerwork.auth.allowed-email-domain:dal.ca}") String allowedDomain) {
        this.pattern =
                Pattern.compile(
                        "^[^@\\s]+@" + Pattern.quote(EmailAddresses.normalize(allowedDomain)) + "$");
    }

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true; // @NotBlank reports empty values
        }
        return pattern.matcher(EmailAddresses.normalize(value)).matches();
    }
}
