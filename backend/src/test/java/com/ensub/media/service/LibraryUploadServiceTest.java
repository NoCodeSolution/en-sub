package com.ensub.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.InvalidRequestException;
import com.ensub.media.exception.PayloadTooLargeException;
import com.ensub.media.repository.LibraryFolderRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.util.unit.DataSize;
import org.springframework.web.multipart.MultipartFile;

class LibraryUploadServiceTest {

    @TempDir
    Path tempDir;

    private Path libraryRoot;
    private LibraryFolderEntity folder;
    private LibraryFolderRepository folderRepository;
    private MediaScanReconciler reconciler;
    private MediaScanner mediaScanner;
    private LibraryUploadService uploadService;

    @BeforeEach
    void setUp() throws IOException {
        MediaSourceEntity localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, "Local Library", "LOCAL");
        libraryRoot = Files.createDirectory(tempDir.resolve("library")).toRealPath();
        folder = new LibraryFolderEntity(localSource, libraryRoot.toString());
        folderRepository = mock(LibraryFolderRepository.class);
        reconciler = mock(MediaScanReconciler.class);
        mediaScanner = mock(MediaScanner.class);
        when(folderRepository.findWithSourceById(1L)).thenReturn(Optional.of(folder));
        uploadService = new LibraryUploadService(
                folderRepository, new LibraryPathGuard(), reconciler, mediaScanner,
                DataSize.ofGigabytes(20), DataSize.ofMegabytes(10));
    }

    private void givenRegisteredItem(String localPath, long size) throws Exception {
        MediaSourceItemEntity item = MediaSourceItemEntity.pendingLocalFile(folder, localPath, size, null);
        var idField = MediaSourceItemEntity.class.getDeclaredField("id");
        idField.setAccessible(true);
        idField.set(item, 9L);
        when(reconciler.registerUploadedFile(anyLong(), anyString(), anyLong(), any()))
                .thenReturn(item);
    }

    @Test
    void uploadsVideoIntoSubdirectoryAtomicallyWithoutLeftoverPartFile() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "Movie.2024.mp4", "video/mp4", "video-bytes".getBytes(StandardCharsets.UTF_8));
        givenRegisteredItem("Movies/2024/Movie.2024.mp4", file.getSize());

        LibraryUploadService.UploadOutcome outcome = uploadService.upload(file, 1L, "Movies/2024");

        assertThat(outcome.created()).isTrue();
        assertThat(outcome.response().localPath()).isEqualTo("Movies/2024/Movie.2024.mp4");
        assertThat(outcome.response().fileType()).isEqualTo("VIDEO");
        assertThat(Files.readString(libraryRoot.resolve("Movies/2024/Movie.2024.mp4"))).isEqualTo("video-bytes");
        try (Stream<Path> files = Files.list(libraryRoot.resolve("Movies/2024"))) {
            assertThat(files.map(p -> p.getFileName().toString())).containsExactly("Movie.2024.mp4");
        }
        verify(mediaScanner).indexSidecars(any());
    }

    @Test
    void interruptedUploadDeletesPartFileAndLeavesNoBrokenTarget() throws Exception {
        MultipartFile broken = mock(MultipartFile.class);
        when(broken.getOriginalFilename()).thenReturn("Broken.mkv");
        when(broken.isEmpty()).thenReturn(false);
        when(broken.getSize()).thenReturn(100L);
        when(broken.getInputStream()).thenReturn(new InputStream() {
            private int read;

            @Override
            public int read() throws IOException {
                if (read++ < 10) {
                    return 'x';
                }
                throw new IOException("connection reset");
            }

            @Override
            public int read(byte[] b, int off, int len) throws IOException {
                int first = read();
                if (first < 0) {
                    return -1;
                }
                b[off] = (byte) first;
                return 1;
            }
        });

        assertThatThrownBy(() -> uploadService.upload(broken, 1L, "sub"))
                .isInstanceOf(InvalidRequestException.class);
        assertThat(libraryRoot.resolve("sub/Broken.mkv")).doesNotExist();
        try (Stream<Path> files = Files.list(libraryRoot.resolve("sub"))) {
            assertThat(files).isEmpty();
        }
    }

    @Test
    void uploadsSubtitleNextToVideoAndInvokesNeighborSidecarIndexing() throws Exception {
        MediaItemSidecarIndexer indexer = mock(MediaItemSidecarIndexer.class);
        when(indexer.indexSidecarsForUploadedSubtitle(1L, "Movie.2024.en.srt")).thenReturn(9L);
        doAnswer(inv -> {
            Consumer<MediaItemSidecarIndexer> consumer = inv.getArgument(0);
            consumer.accept(indexer);
            return null;
        }).when(mediaScanner).forEachSidecarIndexer(any());

        MockMultipartFile srt = new MockMultipartFile(
                "file", "Movie.2024.en.srt", "application/x-subrip",
                "1\n00:00:01,000 --> 00:00:02,000\nHi\n".getBytes(StandardCharsets.UTF_8));

        LibraryUploadService.UploadOutcome outcome = uploadService.upload(srt, 1L, null);

        assertThat(outcome.created()).isTrue();
        assertThat(outcome.response().fileType()).isEqualTo("SUBTITLE");
        assertThat(outcome.response().videoFileId()).isEqualTo(9L);
        assertThat(libraryRoot.resolve("Movie.2024.en.srt")).exists();
        verify(indexer).indexSidecarsForUploadedSubtitle(1L, "Movie.2024.en.srt");
        verify(reconciler, never()).registerUploadedFile(anyLong(), anyString(), anyLong(), any());
    }

    @Test
    void existingFileIsNotOverwrittenAndReturnsExistingRegistration() throws Exception {
        Path existing = libraryRoot.resolve("Movie.mp4");
        Files.write(existing, "original".getBytes(StandardCharsets.UTF_8));
        givenRegisteredItem("Movie.mp4", 8L);
        MockMultipartFile file = new MockMultipartFile(
                "file", "Movie.mp4", "video/mp4", "replacement".getBytes(StandardCharsets.UTF_8));

        LibraryUploadService.UploadOutcome outcome = uploadService.upload(file, 1L, null);

        assertThat(outcome.created()).isFalse();
        assertThat(Files.readString(existing)).isEqualTo("original");
    }

    @Test
    void rejectsTraversalSubdirUnknownExtensionAndOversizedFilesWith413() {
        MockMultipartFile video = new MockMultipartFile("file", "Movie.mp4", "video/mp4", new byte[10]);
        assertThatThrownBy(() -> uploadService.upload(video, 1L, "../outside"))
                .isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> uploadService.upload(video, 1L, "/absolute"))
                .isInstanceOf(InvalidRequestException.class);

        MockMultipartFile text = new MockMultipartFile("file", "notes.txt", "text/plain", new byte[10]);
        assertThatThrownBy(() -> uploadService.upload(text, 1L, null))
                .isInstanceOf(InvalidRequestException.class);

        LibraryUploadService tinyVideoLimit = new LibraryUploadService(
                folderRepository, new LibraryPathGuard(), reconciler, mediaScanner,
                DataSize.ofBytes(5), DataSize.ofMegabytes(10));
        assertThatThrownBy(() -> tinyVideoLimit.upload(video, 1L, null))
                .isInstanceOf(PayloadTooLargeException.class);

        MockMultipartFile srt = new MockMultipartFile("file", "Movie.srt", "text/plain", new byte[10]);
        LibraryUploadService tinySubtitleLimit = new LibraryUploadService(
                folderRepository, new LibraryPathGuard(), reconciler, mediaScanner,
                DataSize.ofGigabytes(20), DataSize.ofBytes(5));
        assertThatThrownBy(() -> tinySubtitleLimit.upload(srt, 1L, null))
                .isInstanceOf(PayloadTooLargeException.class);
        verify(reconciler, never()).registerUploadedFile(anyLong(), anyString(), anyLong(), any());
    }

    @Test
    void deletesWrittenFileWhenDatabaseRegistrationFails() {
        MockMultipartFile video = new MockMultipartFile(
                "file", "Broken.mp4", "video/mp4", "data".getBytes(StandardCharsets.UTF_8));
        when(reconciler.registerUploadedFile(anyLong(), anyString(), anyLong(), any()))
                .thenThrow(new IllegalStateException("DB down"));

        assertThatThrownBy(() -> uploadService.upload(video, 1L, "sub"))
                .isInstanceOf(IllegalStateException.class);
        assertThat(libraryRoot.resolve("sub/Broken.mp4")).doesNotExist();
    }
}
