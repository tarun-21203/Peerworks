package ca.dal.peerwork.project;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.project.dto.BookingDto;
import ca.dal.peerwork.project.dto.ProjectDto;
import ca.dal.peerwork.project.dto.ProposeBookingRequest;
import ca.dal.peerwork.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** US-32: the project a poster and their accepted applicant share, and its booking. */
@RestController
@RequestMapping("/api/v1")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping("/applications/{applicationId}/project")
    public ResponseEntity<ApiResponse<ProjectDto>> getProject(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long currentUserId) {
        return ResponseEntity.ok(ApiResponse.success(projectService.getProject(applicationId, currentUserId)));
    }

    @PostMapping("/applications/{applicationId}/bookings")
    public ResponseEntity<ApiResponse<BookingDto>> proposeBooking(
            @PathVariable Long applicationId,
            @Valid @RequestBody ProposeBookingRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        BookingDto booking = projectService.proposeBooking(applicationId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Booking sent", booking));
    }

    @PostMapping("/bookings/{bookingId}/confirm")
    public ResponseEntity<ApiResponse<BookingDto>> confirmBooking(
            @PathVariable Long bookingId, @AuthenticationPrincipal Long currentUserId) {
        return ResponseEntity.ok(ApiResponse.success(
                "Booking confirmed", projectService.confirmBooking(bookingId, currentUserId)));
    }

    @PostMapping("/bookings/{bookingId}/decline")
    public ResponseEntity<ApiResponse<BookingDto>> declineBooking(
            @PathVariable Long bookingId, @AuthenticationPrincipal Long currentUserId) {
        return ResponseEntity.ok(ApiResponse.success(
                "Booking declined", projectService.declineBooking(bookingId, currentUserId)));
    }
}
