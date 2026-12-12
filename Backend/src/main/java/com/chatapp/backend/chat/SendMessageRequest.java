package com.chatapp.backend.chat;

import com.chatapp.backend.session.dto.Limits;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendMessageRequest(@NotBlank @Size(max = Limits.MAX_MESSAGE_CHARS) String content) {
}
