package ca.dal.peerwork.posting.dto;

/**
 * The filters of the open-postings feed, as sent on the query string. US-13: with
 * {@code matchInterests}, the feed is limited to the domains of the user's profile interests.
 */
public record PostingFeedFilter(String domain, String commitmentType, String query, boolean matchInterests) {}
