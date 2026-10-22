package ca.dal.peerwork.admin.dto;

import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;

/** Identity of the signed-in administrator, returned by the admin access check. */
public record AdminAccessDto(Long id, String name, String email, Role role) {

    public static AdminAccessDto from(User user) {
        return new AdminAccessDto(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
