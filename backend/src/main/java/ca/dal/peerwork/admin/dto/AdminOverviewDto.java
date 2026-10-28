package ca.dal.peerwork.admin.dto;

/** Live counts for the admin overview dashboard (US-28). */
public record AdminOverviewDto(long userCount, long postingCount, long matchCount) {}
