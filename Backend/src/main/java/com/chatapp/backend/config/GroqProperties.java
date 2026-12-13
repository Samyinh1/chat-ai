package com.chatapp.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "groq")
public record GroqProperties(String apiKey, String baseUrl, String model, int maxTokens, String systemPrompt) {
}
