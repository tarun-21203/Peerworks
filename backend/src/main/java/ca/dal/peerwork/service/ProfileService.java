package ca.dal.peerwork.service;

import ca.dal.peerwork.exception.DomainExceptions.InvalidCredentialsException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileAlreadyExistsException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileIncompleteException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileNotFoundException;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.profile.dto.ProfileRequest;
import ca.dal.peerwork.profile.dto.ProfileResponse;
import ca.dal.peerwork.tag.dto.TagDto;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Profile workflows: create (US-04), edit (US-06) and the active-profile gate
 * used by browse, post and apply. Required-field rules are enforced by
 * {@link ProfileRequest} validation, so a saved profile is always complete.
 */
@Service
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final TagService tagService;

    public ProfileService(
            ProfileRepository profileRepository, UserRepository userRepository, TagService tagService) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.tagService = tagService;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getMine(Long userId) {
        return toResponse(findProfile(userId));
    }

    /** US-04 AC1: saves a complete profile, which makes it active. */
    @Transactional
    public ProfileResponse create(Long userId, ProfileRequest request) {
        if (profileRepository.existsByUserId(userId)) {
            throw new ProfileAlreadyExistsException();
        }
        User user = userRepository.findById(userId).orElseThrow(InvalidCredentialsException::new);
        return save(new Profile(user, null, null), request);
    }

    /** US-06 AC1/AC3: updates details and tags; matching reads the new tags. */
    @Transactional
    public ProfileResponse update(Long userId, ProfileRequest request) {
        return save(findProfile(userId), request);
    }

    /** US-04 AC3: active = department set and at least one interest tag. */
    @Transactional(readOnly = true)
    public boolean isActive(Long userId) {
        return profileRepository
                .findByUserId(userId)
                .map(this::isComplete)
                .orElse(false);
    }

    /** Call before browse/post/apply actions (e.g. US-07, US-11, US-14). */
    @Transactional(readOnly = true)
    public void requireActiveProfile(Long userId) {
        if (!isActive(userId)) {
            throw new ProfileIncompleteException();
        }
    }

    private ProfileResponse save(Profile profile, ProfileRequest request) {
        User user = profile.getUser();
        user.setName(request.name().trim());
        profile.setDepartment(request.department().trim());
        profile.setBio(trimmedOrNull(request.bio()));
        tagService.replaceUserTags(user.getId(), request.interestIds(), request.skillIds());
        return toResponse(profileRepository.save(profile));
    }

    /** The bio is optional: a blank one is stored as null, not as an empty string. */
    private static String trimmedOrNull(String text) {
        return StringUtils.hasText(text) ? text.trim() : null;
    }

    private Profile findProfile(Long userId) {
        return profileRepository.findByUserId(userId).orElseThrow(ProfileNotFoundException::new);
    }

    private boolean isComplete(Profile profile) {
        return StringUtils.hasText(profile.getDepartment())
                && tagService.hasInterests(userIdOf(profile));
    }

    private static Long userIdOf(Profile profile) {
        User user = profile.getUser();
        return user.getId();
    }

    private ProfileResponse toResponse(Profile profile) {
        User user = profile.getUser();
        List<TagDto> interests = tagService.interestsOf(user.getId());
        List<TagDto> skills = tagService.skillsOf(user.getId());
        boolean complete = isComplete(profile);
        return new ProfileResponse(
                user.getName(), user.getEmail(), profile.getDepartment(), profile.getBio(), interests, skills, complete);
    }
}
