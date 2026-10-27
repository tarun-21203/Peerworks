package ca.dal.peerwork.message;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.message.dto.ConversationDto;
import ca.dal.peerwork.message.dto.MessageDto;
import ca.dal.peerwork.message.dto.SendMessageRequest;
import ca.dal.peerwork.service.MessageService;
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

/** US-29: messages between the poster and the applicant about one application. */
@RestController
@RequestMapping("/api/v1/applications/{applicationId}/messages")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<ConversationDto>> getConversation(
            @PathVariable Long applicationId,
            @AuthenticationPrincipal Long currentUserId) {
        return ResponseEntity.ok(ApiResponse.success(messageService.getConversation(applicationId, currentUserId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<MessageDto>> sendMessage(
            @PathVariable Long applicationId,
            @Valid @RequestBody SendMessageRequest request,
            @AuthenticationPrincipal Long currentUserId) {
        MessageDto message = messageService.sendMessage(applicationId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Message sent", message));
    }
}
