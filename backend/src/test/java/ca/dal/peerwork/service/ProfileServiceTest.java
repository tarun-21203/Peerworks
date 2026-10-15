package ca.dal.peerwork.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ca.dal.peerwork.exception.ProfileExceptions.ProfileAlreadyExistsException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileIncompleteException;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileNotFoundException;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.profile.dto.ProfileRequest;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class ProfileServiceTest {

    @Mock ProfileRepository profileRepository;
    @Mock UserRepository userRepository;
    @Mock TagService tagService;

    private ProfileService profileService;
    private User user;

    @BeforeEach
    void setUp() {
        profileService = new ProfileService(profileRepository, userRepository, tagService);
        user = new User("Alex", "alex@dal.ca", "hash", Role.STUDENT);
        ReflectionTestUtils.setField(user, "id", 1L);
    }

    private static ProfileRequest request() {
        return new ProfileRequest("Alex", "CS", null, Set.of(1L), null);
    }

    @Test
    void request_defaultsMissingSkillsToEmpty() {
        assertTrue(request().skillIds().isEmpty());
    }

    @Test
    void create_whenProfileExists_throws() {
        when(profileRepository.existsByUserId(1L)).thenReturn(true);
        assertThrows(ProfileAlreadyExistsException.class, () -> profileService.create(1L, request()));
        verify(profileRepository, never()).save(any());
    }

    @Test
    void update_withoutProfile_throws() {
        when(profileRepository.findByUserId(1L)).thenReturn(Optional.empty());
        assertThrows(ProfileNotFoundException.class, () -> profileService.update(1L, request()));
    }

    @Test
    void requireActiveProfile_noProfile_throws() {
        // US-04 AC3: no profile means browse/post/apply is blocked.
        when(profileRepository.findByUserId(1L)).thenReturn(Optional.empty());
        assertThrows(ProfileIncompleteException.class, () -> profileService.requireActiveProfile(1L));
    }

    @Test
    void isActive_withoutInterests_isFalse() {
        // A seeded profile with a department but no tags is still inactive.
        when(profileRepository.findByUserId(1L)).thenReturn(Optional.of(new Profile(user, "CS", null)));
        when(tagService.hasInterests(1L)).thenReturn(false);
        assertFalse(profileService.isActive(1L));
    }

    @Test
    void requireActiveProfile_completeProfile_passes() {
        when(profileRepository.findByUserId(1L)).thenReturn(Optional.of(new Profile(user, "CS", null)));
        when(tagService.hasInterests(1L)).thenReturn(true);
        assertDoesNotThrow(() -> profileService.requireActiveProfile(1L));
    }
}
