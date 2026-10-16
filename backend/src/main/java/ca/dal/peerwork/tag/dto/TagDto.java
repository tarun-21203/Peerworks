package ca.dal.peerwork.tag.dto;

import ca.dal.peerwork.tag.Tag;

public record TagDto(Long id, String name) {

    public static TagDto from(Tag tag) {
        return new TagDto(tag.getId(), tag.getName());
    }
}
