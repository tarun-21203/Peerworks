package ca.dal.peerwork.application;

import ca.dal.peerwork.application.dto.ApplicationDto;
import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.service.ApplicationService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping("/applications/my")
    public ResponseEntity<ApiResponse<List<ApplicationDto>>> getMyApplications(
            @AuthenticationPrincipal Long currentUserId) {
        List<ApplicationDto> applications = applicationService.getUserApplications(currentUserId);
        return ResponseEntity.ok(ApiResponse.success(applications));
    }

    @GetMapping("/postings/{postingId}/applications")
    public ResponseEntity<ApiResponse<List<ApplicationDto>>> getPostingApplications(
            @PathVariable Long postingId,
            @AuthenticationPrincipal Long currentUserId) {
        List<ApplicationDto> applications = applicationService.getPostingApplications(postingId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(applications));
    }

    @PostMapping("/applications/{applicationId}/accept")
    public ResponseEntity<ApiResponse<ApplicationDto>> acceptApplication(
            @PathVariable Long applicationId,
            @AuthenticationPrincipal Long currentUserId) {
        ApplicationDto application = applicationService.acceptApplication(applicationId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Application accepted successfully", application));
    }

    @PostMapping("/applications/{applicationId}/decline")
    public ResponseEntity<ApiResponse<ApplicationDto>> declineApplication(
            @PathVariable Long applicationId,
            @AuthenticationPrincipal Long currentUserId) {
        ApplicationDto application = applicationService.declineApplication(applicationId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Application declined successfully", application));
    }

    @PostMapping("/applications/{applicationId}/complete")
    public ResponseEntity<ApiResponse<ApplicationDto>> completeProject(
            @PathVariable Long applicationId,
            @AuthenticationPrincipal Long currentUserId) {
        ApplicationDto application = applicationService.completeProject(applicationId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Project marked complete", application));
    }
}
