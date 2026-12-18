package com.ensub.translation.exception;

public class InvalidTranslationRequestException extends RuntimeException {

    private final String provider;

    public InvalidTranslationRequestException(String provider, String message) {
        super(message);
        this.provider = provider;
    }

    public String getProvider() {
        return provider;
    }
}
