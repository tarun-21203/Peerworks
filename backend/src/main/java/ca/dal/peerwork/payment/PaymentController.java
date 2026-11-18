package ca.dal.peerwork.payment;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.payment.dto.PayRequest;
import ca.dal.peerwork.payment.dto.PaymentDto;
import ca.dal.peerwork.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Escrow payment API (US-39). Payments are simulated: no real money moves.
 * Any signed-in user can call these endpoints; the service restricts paying
 * to the posting's poster and reading to the poster and the applicant.
 */
@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    /** US-39 AC1: pay on a confirmed booking and hold the agreed amount. */
    @PostMapping
    public ResponseEntity<ApiResponse<PaymentDto>> pay(
            @Valid @RequestBody PayRequest request, @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(ApiResponse.success(paymentService.pay(userId, request)));
    }

    /** US-39 AC1: the poster and the applicant can see the payment status. */
    @GetMapping("/application/{applicationId}")
    public ResponseEntity<ApiResponse<PaymentDto>> paymentStatus(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(ApiResponse.success(paymentService.paymentStatus(userId, applicationId)));
    }

    /** US-41 AC1: the poster marks the project complete and releases the held payment. */
    @PostMapping("/application/{applicationId}/complete")
    public ResponseEntity<ApiResponse<PaymentDto>> complete(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(ApiResponse.success(paymentService.complete(userId, applicationId)));
    }
}
