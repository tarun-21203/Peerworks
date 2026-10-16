package ca.dal.peerwork.tag.dto;

import java.util.List;

/** Every selectable tag, grouped by kind (US-05 AC1). */
public record TagOptionsResponse(List<TagDto> interests, List<TagDto> skills) {}
