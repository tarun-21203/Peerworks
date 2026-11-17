package ca.dal.peerwork.payment;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PayoutRepository extends JpaRepository<PayoutDetails, Long> {

    Optional<PayoutDetails> findByUserId(Long userId);

    boolean existsByUserId(Long userId);
}
