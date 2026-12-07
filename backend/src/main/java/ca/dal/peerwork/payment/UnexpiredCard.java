package ca.dal.peerwork.payment;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** A card expiry (MM/YY) that has not passed yet; the MM/YY format itself is checked by @Pattern. */
@Documented
@Constraint(validatedBy = UnexpiredCardValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface UnexpiredCard {
    String message() default "This card has expired";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
