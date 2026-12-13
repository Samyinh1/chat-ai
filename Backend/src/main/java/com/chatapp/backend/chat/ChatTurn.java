package com.chatapp.backend.chat;

import com.chatapp.backend.session.ChatMessage;

/** One role/content pair sent to the LLM. */
public record ChatTurn(ChatMessage.Role role, String content) {
}
