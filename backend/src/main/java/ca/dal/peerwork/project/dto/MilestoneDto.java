package ca.dal.peerwork.project.dto;

import java.time.LocalDate;

public record MilestoneDto(Long id, String title, LocalDate dueDate, String status) {}
