package ca.dal.peerwork.profile;

import ca.dal.peerwork.profile.dto.ProfileRequest;
import ca.dal.peerwork.profile.dto.ProfileResponse;
import ca.dal.peerwork.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in student's own profile (US-04, US-05, US-06). */
@RestController
@RequestMapping("/api/v1/profile")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    /** 404 when no profile exists yet, so the UI knows to show setup. */
    @GetMapping("/me")
    public ResponseEntity<ProfileResponse> me(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(profileService.getMine(userId));
    }

    @PostMapping
    public ResponseEntity<ProfileResponse> create(
            @AuthenticationPrincipal Long userId, @Valid @RequestBody ProfileRequest request) {
        ProfileResponse created = profileService.create(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/me")
    public ResponseEntity<ProfileResponse> update(
            @AuthenticationPrincipal Long userId, @Valid @RequestBody ProfileRequest request) {
        return ResponseEntity.ok(profileService.update(userId, request));
    }
}
