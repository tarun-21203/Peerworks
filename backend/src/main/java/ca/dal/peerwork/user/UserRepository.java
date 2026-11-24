package ca.dal.peerwork.user;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** US-46 AC2: who a suspended user is told to contact, in a stable order. */
    @Query("SELECT u.email FROM User u WHERE u.role = :role ORDER BY u.email")
    List<String> findEmailsByRole(@Param("role") Role role);
}
