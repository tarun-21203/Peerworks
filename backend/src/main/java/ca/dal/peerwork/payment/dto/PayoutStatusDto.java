package ca.dal.peerwork.payment.dto;

/** Whether the user has payout details set up (US-40 AC2); read at confirm time. */
public record PayoutStatusDto(boolean hasDetails) {}
