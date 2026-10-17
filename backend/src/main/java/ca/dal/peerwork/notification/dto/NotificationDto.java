package ca.dal.peerwork.notification.dto;

import java.time.Instant;

public record NotificationDto(
        Long id,
        String type,
        String message,
        boolean isRead,
        Long relatedId,
        Instant createdAt) {}
