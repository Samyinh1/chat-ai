package com.chatapp.backend.chat;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.anthropic.errors.OverloadedException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.errors.UnauthorizedException;
import com.chatapp.backend.config.AnthropicProperties;
import com.chatapp.backend.config.ChatProperties;
import com.chatapp.backend.session.ChatMessage;
import com.chatapp.backend.session.ChatMessageRepository;
import com.chatapp.backend.session.ChatSession;
import com.chatapp.backend.session.ChatSessionRepository;
import com.chatapp.backend.session.SessionService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * SSE events: start {userMessageId}, token {text}, title {title},
 * done {messageId, inputTokens, outputTokens}, error {code, message, messageId}.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ChatStreamService {

    static final String DEFAULT_TITLE = "New chat";
    static final long EMITTER_TIMEOUT_MS = 5 * 60_000L;

    /** Thrown inside the token callback to abort the upstream call once the browser is gone. */
    static class ClientGoneException extends RuntimeException {
        ClientGoneException() {
            super(null, null, false, false);
        }
    }

    private final SessionService sessionService;
    private final ChatSessionRepository sessions;
    private final ChatMessageRepository messages;
    private final ClaudeStreamer claude;
    private final AnthropicProperties anthropic;
    private final ChatProperties chat;

    /**
     * Runs on the request thread: ownership check (404), persisting the user message, then
     * hands the slow Claude call to a virtual thread. Failures here are plain HTTP errors.
     */
    public SseEmitter start(UUID owner, UUID sessionId, String content) {
        ChatSession session = sessionService.getOwned(owner, sessionId);
        boolean firstMessage = messages.countBySessionId(sessionId) == 0;

        ChatMessage user = messages.save(new ChatMessage(sessionId, ChatMessage.Role.user, content));
        touch(session);

        List<ChatTurn> turns = ContextWindow.trim(
                messages.findBySessionIdOrderByCreatedAtAscIdAsc(sessionId), chat.contextTokenBudget());
        String model = session.getModel() != null ? session.getModel() : anthropic.model();
        String system = session.getSystemPrompt() != null && !session.getSystemPrompt().isBlank()
                ? session.getSystemPrompt() : anthropic.systemPrompt();

        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        AtomicBoolean clientGone = new AtomicBoolean();
        AtomicBoolean finished = new AtomicBoolean();
        Runnable markGone = () -> {
            if (!finished.get()) {
                clientGone.set(true);
            }
        };
        emitter.onCompletion(markGone);
        emitter.onTimeout(markGone);
        emitter.onError(t -> markGone.run());

        Thread.startVirtualThread(() -> {
            try {
                run(emitter, clientGone, session, user, firstMessage, content, model, system, turns);
            } finally {
                finished.set(true);
            }
        });
        return emitter;
    }

    private void run(SseEmitter emitter, AtomicBoolean clientGone, ChatSession session, ChatMessage user,
                     boolean firstMessage, String content, String model, String system, List<ChatTurn> turns) {
        StringBuilder reply = new StringBuilder();
        try {
            send(emitter, "start", Map.of("userMessageId", user.getId()), clientGone);

            ClaudeStreamer.Usage usage = claude.stream(model, system, turns, text -> {
                if (clientGone.get()) {
                    throw new ClientGoneException();
                }
                reply.append(text);
                send(emitter, "token", Map.of("text", text), clientGone);
            });

            ChatMessage saved = saveReply(session, reply, ChatMessage.Status.COMPLETE, usage);
            if (firstMessage && DEFAULT_TITLE.equals(session.getTitle())) {
                String title = titleFrom(content);
                session.setTitle(title);
                sessions.save(session);
                trySend(emitter, "title", Map.of("title", title));
            }
            trySend(emitter, "done", Map.of("messageId", saved.getId(),
                    "inputTokens", usage.inputTokens() == null ? 0 : usage.inputTokens(),
                    "outputTokens", usage.outputTokens() == null ? 0 : usage.outputTokens()));
            emitter.complete();
        } catch (ClientGoneException e) {
            // Stop button or closed tab: keep what was generated so far.
            if (!reply.isEmpty()) {
                saveReply(session, reply, ChatMessage.Status.STOPPED, null);
            }
            log.debug("Client left session {}; saved {} chars as STOPPED", session.getId(), reply.length());
        } catch (Exception e) {
            log.warn("Streaming failed for session {}: {}", session.getId(), e.toString());
            ChatMessage saved = saveReply(session, reply, ChatMessage.Status.ERROR, null);
            String[] err = describe(e);
            trySend(emitter, "error", Map.of("code", err[0], "message", err[1], "messageId", saved.getId()));
            emitter.complete();
        }
    }

    private ChatMessage saveReply(ChatSession session, StringBuilder reply, ChatMessage.Status status,
                                  ClaudeStreamer.Usage usage) {
        ChatMessage m = new ChatMessage(session.getId(), ChatMessage.Role.assistant, reply.toString());
        m.setStatus(status);
        if (usage != null) {
            m.setInputTokens(usage.inputTokens());
            m.setOutputTokens(usage.outputTokens());
        }
        m = messages.save(m);
        touch(session);
        return m;
    }

    private void touch(ChatSession session) {
        session.setUpdatedAt(Instant.now());
        sessions.save(session);
    }

    /** Writes an event; a failed write means the browser disconnected. */
    private void send(SseEmitter emitter, String name, Object data, AtomicBoolean clientGone) {
        try {
            emitter.send(SseEmitter.event().name(name).data(data, MediaType.APPLICATION_JSON));
        } catch (IOException | IllegalStateException e) {
            clientGone.set(true);
            throw new ClientGoneException();
        }
    }

    private void trySend(SseEmitter emitter, String name, Object data) {
        try {
            emitter.send(SseEmitter.event().name(name).data(data, MediaType.APPLICATION_JSON));
        } catch (IOException | IllegalStateException ignored) {
            // Nothing left to tell a client that is gone; the message is already saved.
        }
    }

    static String titleFrom(String content) {
        String oneLine = content.strip().replaceAll("\\s+", " ");
        return oneLine.length() <= 60 ? oneLine : oneLine.substring(0, 57).stripTrailing() + "...";
    }

    /** Maps upstream failures to a stable code plus a message that is safe to show users. */
    static String[] describe(Exception e) {
        if (e instanceof RateLimitException) {
            return new String[]{"rate_limited", "Claude is rate limited right now. Try again in a moment."};
        }
        if (e instanceof OverloadedException) {
            return new String[]{"overloaded", "Claude is overloaded. Try again shortly."};
        }
        if (e instanceof UnauthorizedException) {
            return new String[]{"server_misconfigured", "The server's Claude credentials were rejected."};
        }
        return new String[]{"upstream_error", "Something went wrong while generating the reply."};
    }
}
