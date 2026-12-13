package com.chatapp.backend.chat;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import com.chatapp.backend.session.ChatMessage;

/**
 * Picks which stored messages go to the LLM: newest first until the token budget is spent.
 * Tokens are estimated (about 4 chars each); the API reports exact counts afterwards.
 */
public final class ContextWindow {

    private ContextWindow() {
    }

    static int estimateTokens(String text) {
        return text.length() / 4 + 4;
    }

    /** @param history oldest first, already including the new user message as the last item. */
    public static List<ChatTurn> trim(List<ChatMessage> history, int tokenBudget) {
        List<ChatTurn> kept = new ArrayList<>();
        int used = 0;
        for (int i = history.size() - 1; i >= 0; i--) {
            ChatMessage m = history.get(i);
            // Failed or empty replies carry no useful context.
            if (m.getStatus() == ChatMessage.Status.ERROR || m.getContent().isBlank()) {
                continue;
            }
            int cost = estimateTokens(m.getContent());
            // Always keep the newest message, even if it alone exceeds the budget.
            if (!kept.isEmpty() && used + cost > tokenBudget) {
                break;
            }
            used += cost;
            kept.add(new ChatTurn(m.getRole(), m.getContent()));
        }
        Collections.reverse(kept);
        // A conversation must open with a user turn; drop an orphaned leading reply.
        while (!kept.isEmpty() && kept.get(0).role() != ChatMessage.Role.user) {
            kept.remove(0);
        }
        return kept;
    }
}
