package ca.dal.peerwork.payment;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.exception.DomainExceptions.PayoutDetailsNotFoundException;
import ca.dal.peerwork.payment.dto.PayoutDetailsDto;
import ca.dal.peerwork.payment.dto.PayoutDetailsRequest;
import ca.dal.peerwork.payment.dto.PayoutStatusDto;
import ca.dal.peerwork.service.PayoutService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Payout details API (US-40). A student sets up a bank account so a
 * confirmed booking can be paid out. Every endpoint reads or writes only
 * the caller's own details, and only masked values are ever returned.
 */
@RestController
@RequestMapping("/api/v1/payout-details")
public class PayoutController {

    private final PayoutService payoutService;

    public PayoutController(PayoutService payoutService) {
        this.payoutService = payoutService;
    }

    /** US-40 AC1: save (or replace) the caller's own payout details. */
    @PostMapping
    public ResponseEntity<ApiResponse<PayoutDetailsDto>> save(
            @Valid @RequestBody PayoutDetailsRequest request, @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(
                ApiResponse.success(payoutService.savePayoutDetails(userId, request)));
    }

    /** US-40 AC3: the caller's own masked details, or 404 when none set up. */
    @GetMapping
    public ResponseEntity<ApiResponse<PayoutDetailsDto>> getMine(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(
                ApiResponse.success(
                        payoutService
                                .getPayoutDetails(userId)
                                .orElseThrow(PayoutDetailsNotFoundException::new)));
    }

    /** US-40 AC2: whether the caller has payout details; read at confirm time. */
    @GetMapping("/status")
    public ResponseEntity<ApiResponse<PayoutStatusDto>> status(
            @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(
                ApiResponse.success(new PayoutStatusDto(payoutService.hasPayoutDetails(userId))));
    }
}
