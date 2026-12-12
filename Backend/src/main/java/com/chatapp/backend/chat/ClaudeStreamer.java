package com.chatapp.backend.chat;

import java.util.List;
import java.util.function.Consumer;

/** Seam around the Anthropic SDK so the streaming flow can be tested without the network. */
public interface ClaudeStreamer {

    /** Exact token counts reported by the API; null when the stream ended before they arrived. */
    record Usage(Integer inputTokens, Integer outputTokens) {
    }

    /**
     * Streams a reply, calling {@code onText} per chunk. If {@code onText} throws, the
     * upstream connection is closed and the exception propagates.
     */
    Usage stream(String model, String systemPrompt, List<ChatTurn> turns, Consumer<String> onText);
}
