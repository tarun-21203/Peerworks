package ca.dal.peerwork.service;

import ca.dal.peerwork.admin.dto.AdminAccessDto;
import ca.dal.peerwork.admin.dto.AdminUserDto;
import ca.dal.peerwork.exception.DomainExceptions.UserNotFoundException;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.dto.PostingSummaryDto;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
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
    private final PostingRepository postingRepository;
    private final ProfileRepository profileRepository;

    public AdminService(
            UserRepository userRepository,
            PostingRepository postingRepository,
            ProfileRepository profileRepository) {
        this.userRepository = userRepository;
        this.postingRepository = postingRepository;
        this.profileRepository = profileRepository;
    }

    /** US-25 AC1: identity of the signed-in administrator, for the access check. */
    public AdminAccessDto accessInfo(Long userId) {
        return userRepository
                .findById(userId)
                .map(AdminAccessDto::from)
                .orElseThrow(() -> new IllegalStateException("Authenticated user not found: " + userId));
    }

    /** US-26 AC1: every registered user, in registration order. */
    public List<AdminUserDto> listUsers() {
        return userRepository.findAll(Sort.by(Sort.Direction.ASC, "id")).stream()
                .map(AdminUserDto::from)
                .toList();
    }

    /** US-26 AC2: all postings created by one user, in every status, newest first. */
    public List<PostingSummaryDto> listUserPostings(Long userId) {
        User user =
                userRepository.findById(userId).orElseThrow(() -> new UserNotFoundException(userId));
        String department =
                profileRepository
                        .findByUserId(userId)
                        .map(Profile::getDepartment)
                        .orElse("Student");
        return postingRepository.findByPosterId(userId).stream()
                .map(
                        p ->
                                new PostingSummaryDto(
                                        p.getId(),
                                        p.getTitle(),
                                        p.getDescription(),
                                        p.getSkillNeeded(),
                                        p.getDomain(),
                                        p.getTimeCommitment(),
                                        p.getCommitmentType().name(),
                                        p.getCompensation(),
                                        p.getStatus().name(),
                                        user.getId(),
                                        user.getName(),
                                        department,
                                        p.getCreatedAt()))
                .toList();
    }
}
