package ca.dal.peerwork.auth.dto;

import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;

/** Public representation of an account. Never carries the password hash. */
public record UserDto(
        Long id, String name, String email, Role role, boolean emailVerified, boolean profileComplete) {

    public static UserDto from(User user) {
        // TODO (profile module, US-04): resolve profileComplete from the profile entity.
        return new UserDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole(),
                user.isEmailVerified(),
                false);
    }
}
