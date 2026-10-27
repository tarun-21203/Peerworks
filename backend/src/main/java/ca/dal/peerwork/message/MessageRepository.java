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
}
