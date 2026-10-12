package ca.dal.peerwork.auth;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Validates that an email address belongs to the configured Dal domain
 * (default {@code dal.ca}). PeerWork is restricted to Dalhousie students.
 */
@Documented
@Constraint(validatedBy = DalEmailValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface DalEmail {

    String message() default "A Dal email address (@dal.ca) is required";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
