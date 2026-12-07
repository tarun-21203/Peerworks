package ca.dal.peerwork.payment;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.time.YearMonth;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A card is valid through the last day of its expiry month. */
public class UnexpiredCardValidator implements ConstraintValidator<UnexpiredCard, String> {

    private static final Pattern MONTH_YEAR = Pattern.compile("(0[1-9]|1[0-2])/(\\d{2})");
    private static final int CENTURY = 2000;

    @Override
    public boolean isValid(String expiry, ConstraintValidatorContext context) {
        if (expiry == null) {
            return true; // @NotNull reports a missing expiry
        }
        Matcher matcher = MONTH_YEAR.matcher(expiry);
        if (!matcher.matches()) {
            return true; // @Pattern reports a malformed expiry
        }
        int month = Integer.parseInt(matcher.group(1));
        int year = CENTURY + Integer.parseInt(matcher.group(2));
        return !YearMonth.of(year, month).isBefore(YearMonth.now());
    }
}
