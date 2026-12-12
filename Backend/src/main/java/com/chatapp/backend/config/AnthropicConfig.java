package com.chatapp.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;

@Configuration
public class AnthropicConfig {

    // Fail at startup, not on the first chat, if the key is absent.
    @Bean
    AnthropicClient anthropicClient(AnthropicProperties props) {
        String key = props.apiKey();
        if (key == null || key.isBlank()) {
            throw new IllegalStateException(
                    "ANTHROPIC_API_KEY is not set. Add it to .env (see .env.example) and restart.");
        }
        return AnthropicOkHttpClient.builder().apiKey(key).build();
    }
}
