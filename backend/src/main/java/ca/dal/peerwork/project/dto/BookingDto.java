package ca.dal.peerwork.project.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record BookingDto(
        Long id, String scope, LocalDate dueDate, BigDecimal amount, String status, Instant createdAt) {}
