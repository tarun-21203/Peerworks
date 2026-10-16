package ca.dal.peerwork.tag;

import ca.dal.peerwork.service.TagService;
import ca.dal.peerwork.tag.dto.TagOptionsResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** US-05: lists the shared interest and expertise tags. */
@RestController
@RequestMapping("/api/v1/tags")
public class TagController {

    private final TagService tagService;

    public TagController(TagService tagService) {
        this.tagService = tagService;
    }

    @GetMapping
    public ResponseEntity<TagOptionsResponse> options() {
        return ResponseEntity.ok(tagService.options());
    }
}
