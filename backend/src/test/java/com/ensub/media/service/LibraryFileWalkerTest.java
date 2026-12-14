package com.ensub.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LibraryFileWalkerTest {

    private final LibraryFileWalker walker = new LibraryFileWalker();

    @TempDir
    Path tempDir;

    @Test
    void findsVideoFilesRecursivelyIgnoringNonVideoAndDirectories() throws IOException {
        Files.write(tempDir.resolve("movie.mp4"), new byte[100]);
        Files.createDirectories(tempDir.resolve("series/season1"));
        Files.write(tempDir.resolve("series/season1/episode1.MKV"), new byte[200]);
        Files.write(tempDir.resolve("series/season1/episode2.Avi"), new byte[300]);
        Files.write(tempDir.resolve("clip.webm"), new byte[50]);
        Files.write(tempDir.resolve("clip.m4v"), new byte[60]);
        Files.write(tempDir.resolve("clip.mov"), new byte[70]);

        Files.write(tempDir.resolve("movie.srt"), new byte[10]);
        Files.write(tempDir.resolve("series/season1/episode1.vtt"), new byte[10]);
        Files.write(tempDir.resolve("notes.txt"), new byte[10]);
        Files.write(tempDir.resolve("README"), new byte[10]);
        Files.createDirectories(tempDir.resolve("fake-directory.mp4"));

        List<ScannedVideoFile> scanned = walker.scan(tempDir);

        assertThat(scanned).hasSize(6);
        Map<String, Long> sizesByPath = scanned.stream()
                .collect(Collectors.toMap(ScannedVideoFile::localPath, ScannedVideoFile::size));
        assertThat(sizesByPath).containsExactlyInAnyOrderEntriesOf(Map.of(
                "movie.mp4", 100L,
                "series/season1/episode1.MKV", 200L,
                "series/season1/episode2.Avi", 300L,
                "clip.webm", 50L,
                "clip.m4v", 60L,
                "clip.mov", 70L));
        assertThat(scanned).allSatisfy(file -> {
            assertThat(file.localPath()).doesNotContain("\\");
            assertThat(file.modifiedAt()).isNotNull();
        });
    }

    @Test
    void failsWhenFolderDoesNotExist() {
        assertThatThrownBy(() -> walker.scan(tempDir.resolve("missing")))
                .isInstanceOf(IOException.class);
    }
}
