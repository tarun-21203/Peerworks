package ca.dal.peerwork.profile.dto;

import ca.dal.peerwork.tag.dto.TagDto;
import java.util.List;

/** A profile as shown to its owner. {@code active} gates browse/post/apply (US-04 AC3). */
public record ProfileResponse(
        String name,
        String email,
        String department,
        String bio,
        List<TagDto> interests,
        List<TagDto> skills,
        boolean active) {}
