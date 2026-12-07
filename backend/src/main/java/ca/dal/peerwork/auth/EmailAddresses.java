package ca.dal.peerwork.auth;

import java.util.Locale;

/**
 * The one place an email address is put into its stored form. Accounts are
 * looked up by this form, so registration, login, verification and password
 * reset must all produce exactly the same string for the same address.
 */
public final class EmailAddresses {

    private EmailAddresses() {}

    /**
     * Trims and lower-cases the address. {@link Locale#ROOT} keeps the result
     * independent of the server's default locale: in Turkish, for example,
     * "I" would otherwise lower-case to the dotless "ı" and the account
     * would no longer be found.
     */
    public static String normalize(String address) {
        return address.trim().toLowerCase(Locale.ROOT);
    }
}
