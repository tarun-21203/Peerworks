package ca.dal.peerwork.tag;

import ca.dal.peerwork.service.TagService;
import ca.dal.peerwork.tag.dto.CustomTagRequest;
import ca.dal.peerwork.tag.dto.TagDto;
import ca.dal.peerwork.tag.dto.TagOptionsResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** US-05: lists the shared interest and expertise tags and lets students add their own. */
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

    /** Returns the existing tag if the name is already taken, otherwise creates it. */
    @PostMapping("/interests")
    public ResponseEntity<TagDto> addInterest(@Valid @RequestBody CustomTagRequest request) {
        return ResponseEntity.ok(tagService.addInterest(request.name()));
    }

    @PostMapping("/skills")
    public ResponseEntity<TagDto> addSkill(@Valid @RequestBody CustomTagRequest request) {
        return ResponseEntity.ok(tagService.addSkill(request.name()));
    }
}
