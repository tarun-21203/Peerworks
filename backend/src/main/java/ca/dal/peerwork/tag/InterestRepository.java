package ca.dal.peerwork.tag;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InterestRepository extends JpaRepository<Interest, Long> {

    List<Interest> findAllByOrderByNameAsc();

    Optional<Interest> findByNameIgnoreCase(String name);
}
