package com.chatapp.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.chatapp.backend.chat.ChatTurn;
import com.chatapp.backend.chat.ContextWindow;
import com.chatapp.backend.session.ChatMessage;
import com.chatapp.backend.session.ChatMessage.Role;

class ContextWindowTests {

    static ChatMessage msg(Role r, String text) {
        return new ChatMessage(UUID.randomUUID(), r, text);
    }

    @Test
    void keepsEverythingWithinBudget() {
        List<ChatTurn> t = ContextWindow.trim(List.of(msg(Role.user, "hi"), msg(Role.assistant, "yo"),
                msg(Role.user, "again")), 1000);
        assertThat(t).hasSize(3);
    }

    @Test
    void dropsOldestFirstAndStartsWithUser() {
        String big = "x".repeat(400); // ~104 tokens each
        List<ChatTurn> t = ContextWindow.trim(List.of(msg(Role.user, big), msg(Role.assistant, big),
                msg(Role.user, big)), 230);
        // budget fits two messages; the leading assistant reply is then dropped
        assertThat(t).hasSize(1);
        assertThat(t.get(0).role()).isEqualTo(Role.user);
    }

    @Test
    void alwaysKeepsNewestMessageEvenIfOverBudget() {
        List<ChatTurn> t = ContextWindow.trim(List.of(msg(Role.user, "x".repeat(4000))), 10);
        assertThat(t).hasSize(1);
    }

    @Test
    void skipsErroredAndEmptyReplies() {
        ChatMessage bad = msg(Role.assistant, "partial");
        bad.setStatus(ChatMessage.Status.ERROR);
        List<ChatTurn> t = ContextWindow.trim(List.of(msg(Role.user, "a"), bad, msg(Role.user, "b")), 1000);
        assertThat(t).extracting(ChatTurn::content).containsExactly("a", "b");
    }
}
