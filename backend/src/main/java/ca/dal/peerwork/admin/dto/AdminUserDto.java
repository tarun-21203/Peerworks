package ca.dal.peerwork.admin.dto;

import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/**
 * One row of the admin users list (US-26 AC1), with the suspension state
 * (US-46). Never carries the password hash. suspendedAt and
 * suspensionReason are left out of the JSON while the account is active.
 */
public record AdminUserDto(
        Long id,
        String name,
        String email,
        Role role,
        boolean emailVerified,
        Instant createdAt,
        boolean suspended,
        @JsonInclude(JsonInclude.Include.NON_NULL) Instant suspendedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL) String suspensionReason) {

    public static AdminUserDto from(User user) {
        return new AdminUserDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole(),
                user.isEmailVerified(),
                user.getCreatedAt(),
                user.isSuspended(),
                user.getSuspendedAt(),
                user.getSuspensionReason());
    }
}
