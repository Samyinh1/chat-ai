package com.chatapp.backend.chat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Component;

import com.chatapp.backend.config.GroqProperties;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Streams chat completions from Groq's OpenAI-compatible API over server-sent events. */
@Component
public class GroqStreamer implements LlmStreamer {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final GroqProperties props;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    // Fail at startup, not on the first chat, if the key is absent.
    public GroqStreamer(GroqProperties props) {
        if (props.apiKey() == null || props.apiKey().isBlank()) {
            throw new IllegalStateException("GROQ_API_KEY is not set. Add it to .env and restart.");
        }
        this.props = props;
    }

    @Override
    public Usage stream(String model, String systemPrompt, List<ChatTurn> turns, Consumer<String> onText) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(props.baseUrl() + "/chat/completions"))
                .header("Authorization", "Bearer " + props.apiKey().trim())
                .header("Content-Type", "application/json")
                .header("Accept", "text/event-stream")
                .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body(model, systemPrompt, turns))))
                .build();

        HttpResponse<Stream<String>> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofLines());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while calling Groq", e);
        }

        Integer[] tokens = {null, null}; // input, output
        // Closing the line stream closes the HTTP connection, which cancels generation upstream.
        try (Stream<String> lines = response.body()) {
            if (response.statusCode() / 100 != 2) {
                throw new LlmApiException(response.statusCode(), lines.collect(Collectors.joining("\n")));
            }
            Iterator<String> it = lines.iterator();
            while (it.hasNext()) {
                String line = it.next();
                if (!line.startsWith("data:")) {
                    continue; // blank separators and SSE comments
                }
                String data = line.substring(5).trim();
                if (data.equals("[DONE]")) {
                    break;
                }
                JsonNode chunk = JSON.readTree(data);
                if (chunk.has("error")) {
                    throw new LlmApiException(500, chunk.path("error").toString());
                }
                String text = chunk.path("choices").path(0).path("delta").path("content").asString("");
                if (!text.isEmpty()) {
                    onText.accept(text);
                }
                // Usage arrives on the final chunk: top-level per the OpenAI spec, or under x_groq.
                JsonNode usage = chunk.path("usage");
                if (usage.isMissingNode() || usage.isNull()) {
                    usage = chunk.path("x_groq").path("usage");
                }
                if (usage.has("prompt_tokens")) {
                    tokens[0] = usage.path("prompt_tokens").asInt();
                    tokens[1] = usage.path("completion_tokens").asInt();
                }
            }
        }
        return new Usage(tokens[0], tokens[1]);
    }

    private Map<String, Object> body(String model, String systemPrompt, List<ChatTurn> turns) {
        List<Map<String, String>> messages = new ArrayList<>();
        if (systemPrompt != null && !systemPrompt.isBlank()) {
            messages.add(Map.of("role", "system", "content", systemPrompt));
        }
        for (ChatTurn t : turns) {
            messages.add(Map.of("role", t.role().name(), "content", t.content()));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("max_tokens", props.maxTokens());
        body.put("stream", true);
        body.put("stream_options", Map.of("include_usage", true));
        return body;
    }
}
