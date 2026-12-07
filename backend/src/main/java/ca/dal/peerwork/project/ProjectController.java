package ca.dal.peerwork.project;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.project.dto.BookingDto;
import ca.dal.peerwork.project.dto.CancellationRequest;
import ca.dal.peerwork.project.dto.MilestoneDto;
import ca.dal.peerwork.project.dto.MilestoneRequest;
import ca.dal.peerwork.project.dto.ProjectDto;
import ca.dal.peerwork.project.dto.ProjectSummaryDto;
import ca.dal.peerwork.project.dto.ProposeBookingRequest;
import ca.dal.peerwork.project.dto.SendBackMilestoneRequest;
import ca.dal.peerwork.project.dto.RaiseDisputeRequest;
import ca.dal.peerwork.project.dto.RespondDisputeRequest;
import ca.dal.peerwork.service.ProjectService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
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

    /** US-37: the signed-in student's projects with a confirmed booking, as poster or applicant. */
    @GetMapping("/projects")
    public ResponseEntity<ApiResponse<List<ProjectSummaryDto>>> listMyProjects(
            @AuthenticationPrincipal Long currentUserId) {
        return ResponseEntity.ok(ApiResponse.success(projectService.listMyProjects(currentUserId)));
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
        BookingDto booking = projectService.confirmBooking(bookingId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Booking confirmed", booking));
    }

    @PostMapping("/bookings/{bookingId}/decline")
    public ResponseEntity<ApiResponse<BookingDto>> declineBooking(
            @PathVariable Long bookingId, @AuthenticationPrincipal Long currentUserId) {
        BookingDto booking = projectService.declineBooking(bookingId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Booking declined", booking));
    }

    // US-42: a dispute about a held payment

    /** AC1: either party raises a dispute with a short reason; the payment stays held. */
    @PostMapping("/bookings/{bookingId}/dispute")
    public ResponseEntity<ApiResponse<BookingDto>> raiseDispute(
            @PathVariable Long bookingId,
            @Valid @RequestBody RaiseDisputeRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        BookingDto booking = projectService.raiseDispute(bookingId, request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Dispute raised", booking));
    }

    /** AC2: the other side adds their own account to an open dispute. */
    @PostMapping("/bookings/{bookingId}/dispute/respond")
    public ResponseEntity<ApiResponse<BookingDto>> respondToDispute(
            @PathVariable Long bookingId,
            @Valid @RequestBody RespondDisputeRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        BookingDto booking = projectService.respondToDispute(bookingId, request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Response added", booking));
    }

    // US-33: milestones of the confirmed booking

    @PostMapping("/applications/{applicationId}/milestones")
    public ResponseEntity<ApiResponse<MilestoneDto>> addMilestone(
            @PathVariable Long applicationId,
            @Valid @RequestBody MilestoneRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        MilestoneDto milestone = projectService.addMilestone(applicationId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Milestone added", milestone));
    }

    @PutMapping("/milestones/{milestoneId}")
    public ResponseEntity<ApiResponse<MilestoneDto>> updateMilestone(
            @PathVariable Long milestoneId,
            @Valid @RequestBody MilestoneRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        MilestoneDto milestone = projectService.updateMilestone(milestoneId, request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Milestone updated", milestone));
    }

    /** US-34: the accepted applicant marks a milestone done for the poster to check. */
    @PostMapping("/milestones/{milestoneId}/done")
    public ResponseEntity<ApiResponse<MilestoneDto>> markMilestoneDone(
            @PathVariable Long milestoneId, @AuthenticationPrincipal Long currentUserId) {
        MilestoneDto milestone = projectService.markMilestoneDone(milestoneId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Milestone marked done", milestone));
    }

    /** US-35 AC1: the poster confirms a finished milestone. */
    @PostMapping("/milestones/{milestoneId}/confirm")
    public ResponseEntity<ApiResponse<MilestoneDto>> confirmMilestone(
            @PathVariable Long milestoneId, @AuthenticationPrincipal Long currentUserId) {
        MilestoneDto milestone = projectService.confirmMilestone(milestoneId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Milestone confirmed", milestone));
    }

    /** US-35 AC2: the poster sends a finished milestone back with a note. */
    @PostMapping("/milestones/{milestoneId}/send-back")
    public ResponseEntity<ApiResponse<MilestoneDto>> sendBackMilestone(
            @PathVariable Long milestoneId,
            @Valid @RequestBody SendBackMilestoneRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        MilestoneDto milestone = projectService.sendBackMilestone(milestoneId, request.note(), currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Milestone sent back", milestone));
    }

    @DeleteMapping("/milestones/{milestoneId}")
    public ResponseEntity<ApiResponse<Void>> deleteMilestone(
            @PathVariable Long milestoneId, @AuthenticationPrincipal Long currentUserId) {
        projectService.deleteMilestone(milestoneId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Milestone removed", null));
    }

    // US-38: cancelling a project by agreement

    @PostMapping("/applications/{applicationId}/cancellation")
    public ResponseEntity<ApiResponse<ProjectDto>> requestCancellation(
            @PathVariable Long applicationId,
            @Valid @RequestBody CancellationRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        ProjectDto project = projectService.requestCancellation(applicationId, request.reason(), currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Cancellation requested", project));
    }

    @PostMapping("/applications/{applicationId}/cancellation/agree")
    public ResponseEntity<ApiResponse<ProjectDto>> agreeToCancellation(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long currentUserId) {
        ProjectDto project = projectService.agreeToCancellation(applicationId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Project cancelled", project));
    }

    @PostMapping("/applications/{applicationId}/cancellation/decline")
    public ResponseEntity<ApiResponse<ProjectDto>> declineCancellation(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long currentUserId) {
        ProjectDto project = projectService.declineCancellation(applicationId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Cancellation declined", project));
    }

    // US-36: completing a project

    @PostMapping("/applications/{applicationId}/complete")
    public ResponseEntity<ApiResponse<ProjectDto>> completeProject(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long currentUserId) {
        ProjectDto project = projectService.completeProject(applicationId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Project completed", project));
    }
}
