package com.chatapp.backend.chat;

/** The LLM provider rejected a request; {@code status} is its HTTP status code. */
public class LlmApiException extends RuntimeException {

    private final int status;

    public LlmApiException(int status, String body) {
        super("LLM API returned " + status + ": " + body);
        this.status = status;
    }

    public int status() {
        return status;
    }
}
