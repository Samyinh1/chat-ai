package com.chatapp.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.anthropic.errors.RateLimitException;
import com.chatapp.backend.chat.ClaudeStreamer;
import com.chatapp.backend.session.ChatMessage;
import com.chatapp.backend.session.ChatMessageRepository;
import com.chatapp.backend.session.ChatSessionRepository;
import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ChatStreamTests {

    static final String H = "X-Owner-Id";

    @Autowired MockMvc mvc;
    @Autowired ChatMessageRepository messageRepo;
    @Autowired ChatSessionRepository sessionRepo;
    @MockitoBean ClaudeStreamer claude;

    final String owner = UUID.randomUUID().toString();

    String newSession() throws Exception {
        String body = mvc.perform(post("/api/sessions").header(H, owner))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    String send(String sessionId, String text) throws Exception {
        MvcResult started = mvc.perform(post("/api/sessions/" + sessionId + "/messages").header(H, owner)
                        .contentType(APPLICATION_JSON).content("{\"content\":\"" + text + "\"}"))
                .andExpect(request().asyncStarted()).andReturn();
        // The emitter completes from a virtual thread; wait for it.
        await().until(() -> started.getAsyncResult(2000) != null || started.getResponse().isCommitted());
        return mvc.perform(asyncDispatch(started)).andReturn().getResponse().getContentAsString();
    }

    List<ChatMessage> stored(String sessionId) {
        return messageRepo.findBySessionIdOrderByCreatedAtAscIdAsc(UUID.fromString(sessionId));
    }

    @Test
    void streamsTokensThenSavesCompleteReplyAndTitle() throws Exception {
        when(claude.stream(any(), any(), any(), any())).thenAnswer(inv -> {
            Consumer<String> onText = inv.getArgument(3);
            onText.accept("Hel");
            onText.accept("lo");
            return new ClaudeStreamer.Usage(12, 2);
        });
        String id = newSession();

        String sse = send(id, "Say hello");

        assertThat(sse).contains("event:start").contains("event:token").contains("event:done");
        List<ChatMessage> m = stored(id);
        assertThat(m).extracting(ChatMessage::getRole).containsExactly(ChatMessage.Role.user, ChatMessage.Role.assistant);
        assertThat(m.get(1).getContent()).isEqualTo("Hello");
        assertThat(m.get(1).getStatus()).isEqualTo(ChatMessage.Status.COMPLETE);
        assertThat(m.get(1).getInputTokens()).isEqualTo(12);
        assertThat(m.get(1).getOutputTokens()).isEqualTo(2);
        assertThat(sessionRepo.findById(UUID.fromString(id)).orElseThrow().getTitle()).isEqualTo("Say hello");
    }

    @Test
    void upstreamFailureSavesErrorAndSendsErrorEvent() throws Exception {
        when(claude.stream(any(), any(), any(), any())).thenAnswer(inv -> {
            Consumer<String> onText = inv.getArgument(3);
            onText.accept("part");
            throw RateLimitException.builder().headers(com.anthropic.core.http.Headers.builder().build())
                    .body(com.anthropic.core.JsonValue.from("x")).build();
        });
        String id = newSession();

        String sse = send(id, "hi");

        assertThat(sse).contains("event:error").contains("rate_limited");
        ChatMessage reply = stored(id).get(1);
        assertThat(reply.getStatus()).isEqualTo(ChatMessage.Status.ERROR);
        assertThat(reply.getContent()).isEqualTo("part");
    }

    @Test
    void foreignOwnerGets404AndNothingIsSaved() throws Exception {
        String id = newSession();
        mvc.perform(post("/api/sessions/" + id + "/messages").header(H, UUID.randomUUID().toString())
                        .contentType(APPLICATION_JSON).content("{\"content\":\"hi\"}"))
                .andExpect(status().isNotFound());
        assertThat(stored(id)).isEmpty();
    }

    @Test
    void blankAndOversizedContentIs400() throws Exception {
        String id = newSession();
        mvc.perform(post("/api/sessions/" + id + "/messages").header(H, owner)
                        .contentType(APPLICATION_JSON).content("{\"content\":\"  \"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/sessions/" + id + "/messages").header(H, owner)
                        .contentType(APPLICATION_JSON).content("{\"content\":\"" + "a".repeat(8001) + "\"}"))
                .andExpect(status().isBadRequest());
    }
}
