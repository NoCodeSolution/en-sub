package com.ensub.translation.provider;

import java.util.Optional;

public interface DictionaryDataProvider {

    String getProviderCode();

    Optional<DictionaryEntry> lookup(String word, String languageCode);
}
