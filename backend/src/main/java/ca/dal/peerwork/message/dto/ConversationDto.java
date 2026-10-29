package ca.dal.peerwork.message.dto;

import java.util.List;

/**
 * US-29: the conversation about one application, seen by the poster or the applicant.
 * {@code readOnlyReason} says why {@code canSend} is false, and is null while it is open.
 */
public record ConversationDto(
        Long applicationId,
        Long postingId,
        String postingTitle,
        String otherPersonName,
        boolean canSend,
        String readOnlyReason,
        List<MessageDto> messages) {}
