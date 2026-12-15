package com.ensub.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ensub.media.exception.InvalidRequestException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LibraryPathGuardTest {

    private final LibraryPathGuard guard = new LibraryPathGuard();

    @TempDir
    Path tempDir;

    private Path library;
    private Path outsideSecret;

    @BeforeEach
    void setUp() throws IOException {
        library = Files.createDirectory(tempDir.resolve("library")).toRealPath();
        Path outside = Files.createDirectory(tempDir.resolve("library-secret")).toRealPath();
        Files.createDirectories(library.resolve("sub"));
        Files.write(library.resolve("sub/video.mp4"), new byte[10]);
        outsideSecret = Files.write(outside.resolve("secret.mp4"), new byte[20]);
    }

    @Test
    void resolvesExistingFileInsideFolder() {
        Optional<Path> resolved = guard.resolveFileInside(library, "sub/video.mp4");

        assertThat(resolved).contains(library.resolve("sub/video.mp4"));
        assertThat(guard.resolveFileInside(library, "sub\\video.mp4"))
                .contains(library.resolve("sub/video.mp4"));
    }

    @Test
    void rejectsDotDotAndBackslashTraversal() {
        assertThat(guard.resolveFileInside(library, "../library-secret/secret.mp4")).isEmpty();
        assertThat(guard.resolveFileInside(library, "..\\library-secret\\secret.mp4")).isEmpty();
        assertThat(guard.resolveFileInside(library, "sub/../../library-secret/secret.mp4")).isEmpty();
        assertThat(guard.resolveFileInside(library, "sub/..\\..\\library-secret/secret.mp4")).isEmpty();
        assertThat(guard.resolveFileInside(library, "..")).isEmpty();
    }

    @Test
    void rejectsAbsolutePathsAndBlankOrDirectoryPaths() {
        assertThat(guard.resolveFileInside(library, outsideSecret.toString())).isEmpty();
        assertThat(guard.resolveFileInside(library, "/etc/passwd")).isEmpty();
        assertThat(guard.resolveFileInside(library, "C:\\Windows\\win.ini")).isEmpty();
        assertThat(guard.resolveFileInside(library, "")).isEmpty();
        assertThat(guard.resolveFileInside(library, "   ")).isEmpty();
        assertThat(guard.resolveFileInside(library, null)).isEmpty();
        assertThat(guard.resolveFileInside(library, ".")).isEmpty();
        assertThat(guard.resolveFileInside(library, "sub")).isEmpty();
        assertThat(guard.resolveFileInside(library, "missing.mp4")).isEmpty();
    }

    @Test
    void rejectsSymlinkEscapingFolderWhenSymlinksSupported() throws IOException {
        Path link = library.resolve("escape.mp4");
        try {
            Files.createSymbolicLink(link, outsideSecret);
        } catch (UnsupportedOperationException | SecurityException | IOException e) {
            return;
        }

        assertThat(guard.resolveFileInside(library, "escape.mp4")).isEmpty();
    }

    @Test
    void checksSymlinkedAncestorBeforeCreatingSubdirectoriesOutside() throws IOException {
        Path outsideDir = outsideSecret.getParent();
        Path link = library.resolve("escape");
        try {
            Files.createSymbolicLink(link, outsideDir);
        } catch (UnsupportedOperationException | SecurityException | IOException e) {
            return;
        }

        try {
            assertThatThrownBy(() -> guard.resolveOrCreateDirectoryInside(library, "escape/new-sub"))
                    .isInstanceOf(InvalidRequestException.class);
            assertThat(outsideDir.resolve("new-sub")).doesNotExist();
        } finally {
            Files.deleteIfExists(link);
        }
    }

    @Test
    void detectsOverlappingFoldersWithoutConfusingSiblingPrefixes() {
        assertThat(guard.overlaps(library, library.resolve("sub"))).isTrue();
        assertThat(guard.overlaps(library, outsideSecret.getParent())).isFalse();
    }

    @Test
    void validatesFolderRegistrationPath() throws IOException {
        assertThat(guard.requireReadableDirectory(library.resolve("sub/..").toString())).isEqualTo(library);
        assertThatThrownBy(() -> guard.requireReadableDirectory(outsideSecret.toString()))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> guard.requireReadableDirectory(tempDir.resolve("nope").toString()))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> guard.requireReadableDirectory(" "))
                .isInstanceOf(InvalidRequestException.class);
    }
}
