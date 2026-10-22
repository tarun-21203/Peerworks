package ca.dal.peerwork.admin;

import ca.dal.peerwork.admin.dto.AdminAccessDto;
import ca.dal.peerwork.service.AdminService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin area API (US-25 to US-28). SecurityConfig restricts this whole path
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
}
