package ca.dal.peerwork.auth.dto;

import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;

/** Public representation of an account. Never carries the password hash. */
public record UserDto(
        Long id, String name, String email, Role role, boolean emailVerified, boolean profileComplete) {

    /** {@code profileComplete} is the active-profile rule from US-04 AC3. */
    public static UserDto from(User user, boolean profileComplete) {
        return new UserDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole(),
                user.isEmailVerified(),
                profileComplete);
    }
}
