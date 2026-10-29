package ca.dal.peerwork.message;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface MessageRepository extends JpaRepository<Message, Long> {

    /** Oldest first; the id keeps messages sent in the same instant in the order they were saved. */
    @Query("SELECT m FROM Message m JOIN FETCH m.sender WHERE m.conversation.application.id = :applicationId "
            + "ORDER BY m.createdAt ASC, m.id ASC")
    List<Message> findByApplicationId(@Param("applicationId") Long applicationId);

    /**
     * US-30: the latest message of every conversation the user is part of, newest first. Ids rather
     * than times decide "latest", since messages sent in the same second share a time in MySQL.
     */
    @Query("SELECT m FROM Message m JOIN FETCH m.conversation c JOIN FETCH c.application a "
            + "JOIN FETCH a.posting p JOIN FETCH p.poster JOIN FETCH a.applicant "
            + "WHERE (p.poster.id = :userId OR a.applicant.id = :userId) "
            + "AND m.id = (SELECT MAX(latest.id) FROM Message latest WHERE latest.conversation = c) "
            + "ORDER BY m.id DESC")
    List<Message> findLatestPerConversationForUser(@Param("userId") Long userId);

    /** US-30: conversations with a message from the other person that the user has not read yet. */
    @Query("SELECT DISTINCT c.id FROM Message m JOIN m.conversation c JOIN c.application a JOIN a.posting p "
            + "WHERE m.sender.id <> :userId AND ("
            + "(p.poster.id = :userId AND (c.posterLastReadMessageId IS NULL OR m.id > c.posterLastReadMessageId)) "
            + "OR (a.applicant.id = :userId "
            + "AND (c.applicantLastReadMessageId IS NULL OR m.id > c.applicantLastReadMessageId)))")
    List<Long> findUnreadConversationIdsForUser(@Param("userId") Long userId);
}
