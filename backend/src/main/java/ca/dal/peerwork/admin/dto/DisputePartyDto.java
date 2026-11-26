package ca.dal.peerwork.admin.dto;

import ca.dal.peerwork.user.User;

/** US-47 AC1: one of the two students in a dispute, so the administrator can reach them. */
public record DisputePartyDto(Long id, String name, String email) {

    public static DisputePartyDto from(User user) {
        return new DisputePartyDto(user.getId(), user.getName(), user.getEmail());
    }
}
