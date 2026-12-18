package com.ensub.translation.api.dto;

public record TranslationErrorResponse(String error, String provider, String message) {
}
