package ca.dal.peerwork.auth.dto;

public record AuthResponse(String accessToken, String tokenType, UserDto user) {

    public static AuthResponse bearer(String accessToken, UserDto user) {
        return new AuthResponse(accessToken, "Bearer", user);
    }
}
