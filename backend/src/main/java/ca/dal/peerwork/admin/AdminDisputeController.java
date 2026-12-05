package ca.dal.peerwork.admin;

import ca.dal.peerwork.admin.dto.AdminDisputeDto;
import ca.dal.peerwork.admin.dto.ResolveDisputeRequest;
import ca.dal.peerwork.project.DisputeOutcome;
import ca.dal.peerwork.project.DisputeStatus;
import ca.dal.peerwork.service.DisputeService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * US-47: administrators review payment disputes and decide them. SecurityConfig restricts
 * {@code /api/v1/admin/**} to administrators: students get 403 and anonymous requests get 401.
 * A dispute is addressed by its booking id, the booking it was raised on (US-42).
 */
@RestController
@RequestMapping("/api/v1/admin/disputes")
public class AdminDisputeController {

    private final DisputeService disputeService;

    public AdminDisputeController(DisputeService disputeService) {
        this.disputeService = disputeService;
    }

    /** AC1: the open disputes (the default), or the decided ones with {@code ?status=RESOLVED}. */
    @GetMapping
    public List<AdminDisputeDto> disputes(@RequestParam(defaultValue = "OPEN") DisputeStatus status) {
        return disputeService.listDisputes(status);
    }

    /** AC1: one dispute, with both accounts, the agreed scope and the milestones. */
    @GetMapping("/{bookingId}")
    public AdminDisputeDto dispute(@PathVariable Long bookingId) {
        return disputeService.getDispute(bookingId);
    }

    /** AC2/AC3: release the payment to the applicant or refund it to the poster, with a note. */
    @PostMapping("/{bookingId}/resolve")
    public AdminDisputeDto resolve(
            @PathVariable Long bookingId,
            @Valid @RequestBody ResolveDisputeRequest request,
            @AuthenticationPrincipal Long administratorId) {
        DisputeOutcome outcome = DisputeOutcome.valueOf(request.outcome());
        return disputeService.resolve(bookingId, outcome, request.note(), administratorId);
    }
}
