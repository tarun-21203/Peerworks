package ca.dal.peerwork.message;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.message.dto.ConversationSummaryDto;
import ca.dal.peerwork.service.MessageService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** US-30: the signed-in student's conversations, newest message first. */
@RestController
@RequestMapping("/api/v1/conversations")
public class ConversationController {

    private final MessageService messageService;

    public ConversationController(MessageService messageService) {
        this.messageService = messageService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ConversationSummaryDto>>> listConversations(
            @AuthenticationPrincipal Long currentUserId) {
        return ResponseEntity.ok(ApiResponse.success(messageService.listConversations(currentUserId)));
    }
}
