package com.chatapp.backend.chat;

import java.util.List;
import java.util.function.Consumer;

import org.springframework.stereotype.Component;

import com.anthropic.client.AnthropicClient;
import com.anthropic.core.http.StreamResponse;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.RawMessageStreamEvent;
import com.chatapp.backend.config.AnthropicProperties;
import com.chatapp.backend.session.ChatMessage;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class AnthropicClaudeStreamer implements ClaudeStreamer {

    private final AnthropicClient client;
    private final AnthropicProperties props;

    @Override
    public Usage stream(String model, String systemPrompt, List<ChatTurn> turns, Consumer<String> onText) {
        MessageCreateParams.Builder params = MessageCreateParams.builder()
                .model(model)
                .maxTokens(props.maxTokens())
                .system(systemPrompt);
        for (ChatTurn t : turns) {
            if (t.role() == ChatMessage.Role.user) {
                params.addUserMessage(t.content());
            } else {
                params.addAssistantMessage(t.content());
            }
        }

        long[] tokens = {-1, -1}; // input, output
        // try-with-resources closes the HTTP stream, which cancels generation upstream.
        try (StreamResponse<RawMessageStreamEvent> events = client.messages().createStreaming(params.build())) {
            events.stream().forEach(e -> {
                e.messageStart().ifPresent(s -> tokens[0] = s.message().usage().inputTokens());
                e.contentBlockDelta().ifPresent(d ->
                        d.delta().text().ifPresent(t -> onText.accept(t.text())));
                e.messageDelta().ifPresent(d -> tokens[1] = d.usage().outputTokens());
            });
        }
        return new Usage(tokens[0] < 0 ? null : (int) tokens[0], tokens[1] < 0 ? null : (int) tokens[1]);
    }
}
