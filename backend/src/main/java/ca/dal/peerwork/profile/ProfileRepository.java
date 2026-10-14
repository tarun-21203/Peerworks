package ca.dal.peerwork.profile;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ProfileRepository extends JpaRepository<Profile, Long> {
    Optional<Profile> findByUserId(Long userId);

    @Query("SELECT p FROM Profile p JOIN FETCH p.user WHERE p.user.id IN :userIds AND p.department IS NOT NULL")
    List<Profile> findByUserIdsWithDepartment(@Param("userIds") List<Long> userIds);
}
