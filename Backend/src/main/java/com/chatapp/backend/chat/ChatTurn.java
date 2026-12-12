package com.chatapp.backend.chat;

import com.chatapp.backend.session.ChatMessage;

/** One role/content pair sent to Claude. */
public record ChatTurn(ChatMessage.Role role, String content) {
}
