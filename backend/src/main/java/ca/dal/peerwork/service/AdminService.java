package ca.dal.peerwork.service;

import ca.dal.peerwork.admin.dto.AdminAccessDto;
import ca.dal.peerwork.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Backs the admin area (US-25 to US-28). Every endpoint here is reached only
 * through {@code /api/v1/admin/**}, which SecurityConfig restricts to
 * administrators.
 */
@Service
@Transactional(readOnly = true)
public class AdminService {

    private final UserRepository userRepository;

    public AdminService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** US-25 AC1: identity of the signed-in administrator, for the access check. */
    public AdminAccessDto accessInfo(Long userId) {
        return userRepository
                .findById(userId)
                .map(AdminAccessDto::from)
                .orElseThrow(() -> new IllegalStateException("Authenticated user not found: " + userId));
    }
}
