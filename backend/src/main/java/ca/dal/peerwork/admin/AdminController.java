package ca.dal.peerwork.admin;

import ca.dal.peerwork.admin.dto.AdminAccessDto;
import ca.dal.peerwork.admin.dto.AdminOverviewDto;
import ca.dal.peerwork.admin.dto.AdminUserDto;
import ca.dal.peerwork.admin.dto.RemovePostingRequest;
import ca.dal.peerwork.admin.dto.SuspendUserRequest;
import ca.dal.peerwork.posting.dto.PostingSummaryDto;
import ca.dal.peerwork.service.AdminService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin area API (US-25 to US-28, US-46). SecurityConfig restricts this whole path
 * to administrators: students get 403 and anonymous requests get 401.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    /** US-25 AC1: an administrator can enter the admin area. */
    @GetMapping("/access")
    public AdminAccessDto access(@AuthenticationPrincipal Long userId) {
        return adminService.accessInfo(userId);
    }

    /** US-26 AC1: list all users. */
    @GetMapping("/users")
    public List<AdminUserDto> users() {
        return adminService.listUsers();
    }

    /** US-26 AC2: see a user's posts. */
    @GetMapping("/users/{userId}/postings")
    public List<PostingSummaryDto> userPostings(@PathVariable Long userId) {
        return adminService.listUserPostings(userId);
    }

    /** US-46 AC1: suspend a user with a short reason. */
    @PostMapping("/users/{userId}/suspend")
    public AdminUserDto suspendUser(
            @PathVariable Long userId, @Valid @RequestBody SuspendUserRequest request) {
        return adminService.suspendUser(userId, request.reason());
    }

    /** US-46 AC3: reinstate a suspended user. */
    @PostMapping("/users/{userId}/reinstate")
    public AdminUserDto reinstateUser(@PathVariable Long userId) {
        return adminService.reinstateUser(userId);
    }

    /** US-27 AC1: list all posts, in every status. */
    @GetMapping("/postings")
    public List<PostingSummaryDto> postings() {
        return adminService.listAllPostings();
    }

    /** US-45 AC1: remove a posting with a reason and notify its poster. */
    @PostMapping("/postings/{postingId}/remove")
    public void removePosting(
            @PathVariable Long postingId, @Valid @RequestBody RemovePostingRequest request) {
        adminService.removePosting(postingId, request.reason());
    }

    /** US-28: live counts of users, posts and matches. */
    @GetMapping("/overview")
    public AdminOverviewDto overview() {
        return adminService.overview();
    }
}
