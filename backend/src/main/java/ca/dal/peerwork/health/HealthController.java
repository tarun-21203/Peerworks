package ca.dal.peerwork.health;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Liveness probe for the deploy job: once the API has restarted it checks this
 * path on the VM and through the public URL, without a token.
 */
@RestController
public class HealthController {

    public static final String PATH = "/api/v1/health";

    @GetMapping(PATH)
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }
}
