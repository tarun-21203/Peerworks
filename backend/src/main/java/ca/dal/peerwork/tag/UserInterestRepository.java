package ca.dal.peerwork.tag;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserInterestRepository extends JpaRepository<UserInterest, Long> {

    List<UserInterest> findByUserIdOrderByInterestNameAsc(Long userId);

    boolean existsByUserId(Long userId);

    /** Users who picked the interest with this name, in any letter case (US-21 matching). */
    @Query("SELECT DISTINCT u.userId FROM UserInterest u WHERE LOWER(u.interest.name) = LOWER(:name)")
    List<Long> findUserIdsByInterestName(@Param("name") String name);

    /** Bulk delete runs immediately, so replacement rows can be inserted right after. */
    @Modifying
    @Query("DELETE FROM UserInterest u WHERE u.userId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}
