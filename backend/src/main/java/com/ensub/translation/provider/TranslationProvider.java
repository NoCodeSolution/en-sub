package com.ensub.translation.provider;

public interface TranslationProvider {

    String getProviderCode();

    TranslationResult translate(String text, String sourceLang, String targetLang);
}
