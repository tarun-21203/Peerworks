package ca.dal.peerwork.message.dto;

import java.time.Instant;

/** One message as the reader sees it; {@code mine} is true for the reader's own messages. */
public record MessageDto(Long id, Long senderId, String senderName, String body, boolean mine, Instant sentAt) {}
