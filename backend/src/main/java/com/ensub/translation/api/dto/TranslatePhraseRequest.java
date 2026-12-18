package com.ensub.translation.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TranslatePhraseRequest(
        @NotBlank @Size(max = 500) String text,
        @NotBlank @Size(min = 2, max = 10)
        @Pattern(regexp = "^[A-Za-z]{2}([_-][A-Za-z0-9]{2,8})?$", message = "must be an ISO language code (2-10 characters)")
        String sourceLang,
        @NotBlank @Size(min = 2, max = 10)
        @Pattern(regexp = "^[A-Za-z]{2}([_-][A-Za-z0-9]{2,8})?$", message = "must be an ISO language code (2-10 characters)")
        String targetLang,
        @Size(max = 500) String context) {
}
