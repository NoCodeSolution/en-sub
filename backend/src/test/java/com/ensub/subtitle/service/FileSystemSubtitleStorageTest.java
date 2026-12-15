package com.ensub.subtitle.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import com.ensub.subtitle.exception.SubtitleNotFoundException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FileSystemSubtitleStorageTest {

    @TempDir
    Path tempDir;

    @Test
    void savesLoadsAndDeletesVttFiles() {
        Path dir = tempDir.resolve("nested/subtitles");
        FileSystemSubtitleStorage storage = new FileSystemSubtitleStorage(dir.toString());
        storage.init();

        assertThat(Files.isDirectory(dir)).isTrue();
        byte[] content = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHi\n".getBytes(StandardCharsets.UTF_8);
        String key = storage.save(content);

        assertThat(key).endsWith(".vtt");
        assertThat(storage.load(key)).isEqualTo(content);

        storage.delete(key);
        assertThatThrownBy(() -> storage.load(key)).isInstanceOf(SubtitleNotFoundException.class);
        storage.delete(key);
    }

    @Test
    void rejectsTraversalAndMalformedStorageKeys() {
        FileSystemSubtitleStorage storage = new FileSystemSubtitleStorage(tempDir.toString());
        storage.init();

        for (String bad : new String[] {"../escape.vtt", "..\\escape.vtt", "/abs.vtt", "not-a-uuid.vtt", null}) {
            assertThatThrownBy(() -> storage.load(bad)).isInstanceOf(InvalidSubtitleException.class);
            assertThatThrownBy(() -> storage.delete(bad)).isInstanceOf(InvalidSubtitleException.class);
        }
    }

    @Test
    void rejectsSymlinkInsideStoragePointingOutside() throws IOException {
        Path outside = Files.write(tempDir.resolve("outside.vtt"), new byte[3]);
        Path storageDir = Files.createDirectory(tempDir.resolve("storage"));
        FileSystemSubtitleStorage storage = new FileSystemSubtitleStorage(storageDir.toString());
        storage.init();

        String key = "11111111-1111-1111-1111-111111111111.vtt";
        Path link = storageDir.resolve(key);
        try {
            Files.createSymbolicLink(link, outside);
        } catch (UnsupportedOperationException | SecurityException | IOException e) {
            return;
        }

        try {
            assertThatThrownBy(() -> storage.load(key)).isInstanceOf(InvalidSubtitleException.class);
        } finally {
            Files.deleteIfExists(link);
        }
    }
}
