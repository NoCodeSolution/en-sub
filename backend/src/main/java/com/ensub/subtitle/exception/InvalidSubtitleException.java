package com.ensub.subtitle.exception;

public class InvalidSubtitleException extends RuntimeException {

    public InvalidSubtitleException(String message) {
        super(message);
    }

    public InvalidSubtitleException(String message, Throwable cause) {
        super(message, cause);
    }
}
