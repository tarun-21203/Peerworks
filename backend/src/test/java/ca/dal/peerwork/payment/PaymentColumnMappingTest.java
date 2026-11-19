package ca.dal.peerwork.payment;

import static org.junit.jupiter.api.Assertions.assertEquals;

import jakarta.persistence.Column;
import java.lang.reflect.Field;
import org.junit.jupiter.api.Test;

/**
 * Regression test for the backend startup crash Harsh hit on MySQL after
 * US-39 merged: the migrations create the last-four columns as CHAR(4)
 * (V11 card_last4, V12 account_last4), but the entities declared them with
 * only length = 4, which Hibernate maps to VARCHAR(4). With ddl-auto:
 * validate, Hibernate refuses to start on MySQL when the types differ, so
 * the backend crashed on startup. The H2 tests never caught it because H2
 * treats CHAR and VARCHAR as compatible. These tests pin the mapping to
 * CHAR(4) so the mismatch can never come back.
 */
class PaymentColumnMappingTest {

    @Test
    void paymentCardLast4MapsToChar4() throws NoSuchFieldException {
        assertColumnDefinitionIsChar4(Payment.class, "cardLast4");
    }

    @Test
    void payoutDetailsAccountLast4MapsToChar4() throws NoSuchFieldException {
        assertColumnDefinitionIsChar4(PayoutDetails.class, "accountLast4");
    }

    private void assertColumnDefinitionIsChar4(Class<?> entity, String fieldName)
            throws NoSuchFieldException {
        Field field = entity.getDeclaredField(fieldName);
        Column column = field.getAnnotation(Column.class);
        assertEquals(
                "CHAR(4)",
                column.columnDefinition(),
                entity.getSimpleName()
                        + "."
                        + fieldName
                        + " must map to CHAR(4) to match the migration, or "
                        + "Hibernate validation fails on MySQL and the backend refuses to start");
    }
}
