package com.ensub.subtitle.service;

public interface SubtitleStorage {

    String save(byte[] content);

    byte[] load(String storageKey);

    void delete(String storageKey);
}
