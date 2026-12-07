package ca.dal.peerwork.posting;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.posting.dto.MyPostingDto;
import ca.dal.peerwork.posting.dto.PostingDetailDto;
import ca.dal.peerwork.posting.dto.PostingFeedFilter;
import ca.dal.peerwork.posting.dto.PostingSummaryDto;
import ca.dal.peerwork.application.dto.ApplicationDto;
import ca.dal.peerwork.application.dto.ApplyPostingRequest;
import ca.dal.peerwork.service.ApplicationService;
import ca.dal.peerwork.service.PostingService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/postings")
public class PostingController {

    private final PostingService postingService;
    private final ApplicationService applicationService;

    public PostingController(PostingService postingService, ApplicationService applicationService) {
        this.postingService = postingService;
        this.applicationService = applicationService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<PostingSummaryDto>>> getOpenPostings(
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) String commitmentType,
            @RequestParam(required = false, name = "q") String query,
            @RequestParam(defaultValue = "false") boolean matchInterests,
            @AuthenticationPrincipal Long currentUserId) {
        PostingFeedFilter filter = new PostingFeedFilter(domain, commitmentType, query, matchInterests);
        List<PostingSummaryDto> postings = postingService.getOpenPostings(filter, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(postings));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<PostingDetailDto>> getPostingById(
            @PathVariable Long id,
            @AuthenticationPrincipal Long currentUserId) {
        PostingDetailDto details = postingService.getPostingDetails(id, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(details));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<PostingDetailDto>> createPosting(
            @Valid @RequestBody CreatePostingRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        PostingDetailDto created = postingService.createPosting(request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Posting created successfully", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<PostingDetailDto>> updatePosting(
            @PathVariable Long id,
            @Valid @RequestBody CreatePostingRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        PostingDetailDto updated = postingService.updatePosting(id, request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Posting updated successfully", updated));
    }

    @PostMapping("/{id}/close")
    public ResponseEntity<ApiResponse<PostingDetailDto>> closePosting(
            @PathVariable Long id,
            @AuthenticationPrincipal Long currentUserId) {
        PostingDetailDto closed = postingService.closePosting(id, currentUserId);
        return ResponseEntity.ok(ApiResponse.success("Posting closed", closed));
    }

    @PostMapping("/{id}/applications")
    public ResponseEntity<ApiResponse<ApplicationDto>> applyToPosting(
            @PathVariable("id") Long postingId,
            @Valid @RequestBody ApplyPostingRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        ApplicationDto application = applicationService.applyToPosting(postingId, request, currentUserId);
        ApiResponse<ApplicationDto> body = ApiResponse.success("Application submitted successfully", application);
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<MyPostingDto>>> getMyPostings(
            @AuthenticationPrincipal Long currentUserId) {
        List<MyPostingDto> myPostings = postingService.getUserPostings(currentUserId);
        return ResponseEntity.ok(ApiResponse.success(myPostings));
    }
}
