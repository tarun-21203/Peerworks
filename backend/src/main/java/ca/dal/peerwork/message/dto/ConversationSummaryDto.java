package ca.dal.peerwork.message.dto;

import java.time.Instant;

/** US-30: one conversation in the reader's Messages list, with its latest message. */
public record ConversationSummaryDto(
        Long applicationId,
        Long postingId,
        String postingTitle,
        String otherPersonName,
        String lastMessage,
        Instant lastMessageAt,
        boolean unread) {}
