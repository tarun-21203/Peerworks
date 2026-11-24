package ca.dal.peerwork.project.dto;

import java.time.LocalDate;

/** sendBackNote (US-35) is the poster's note when they sent it back, or null. */
public record MilestoneDto(Long id, String title, LocalDate dueDate, String status, String sendBackNote) {}
