package com.ensub.subtitle.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.media.service.LibraryPathGuard;
import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.domain.SubtitleTrackEntity;
import com.ensub.subtitle.exception.InvalidSubtitleException;
import com.ensub.subtitle.repository.SubtitleTrackRepository;
import java.io.IOException;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class SidecarSubtitleScannerTest {

    private static final String SRT = "1\n00:00:01,000 --> 00:00:02,000\nHello\n";

    @TempDir
    Path tempDir;

    private Path libraryRoot;
    private Path storageDir;
    private SubtitleTrackRepository trackRepository;
    private SidecarSubtitleScanner scanner;
    private MediaSourceEntity localSource;
    private LibraryFolderEntity folder;
    private MediaSourceItemEntity item;
    private final List<SubtitleTrackEntity> store = new ArrayList<>();

    @BeforeEach
    void setUp() throws Exception {
        localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, MediaSourceEntity.LOCAL_NAME, "LOCAL");
        libraryRoot = Files.createDirectory(tempDir.resolve("library")).toRealPath();
        storageDir = tempDir.resolve("storage");
        folder = new LibraryFolderEntity(localSource, libraryRoot.toString());

        MediaSourceItemRepository itemRepository = mock(MediaSourceItemRepository.class);
        trackRepository = mock(SubtitleTrackRepository.class);

        lenient().when(itemRepository.findDetailedByIdAndMediaSourceCode(7L, MediaSourceEntity.LOCAL_CODE))
                .thenAnswer(inv -> Optional.ofNullable(item));
        lenient().when(itemRepository.findById(7L)).thenAnswer(inv -> Optional.ofNullable(item));

        AtomicLong ids = new AtomicLong(1);
        lenient().when(trackRepository.saveAndFlush(any(SubtitleTrackEntity.class))).thenAnswer(inv -> {
            SubtitleTrackEntity entity = inv.getArgument(0);
            Field idField = SubtitleTrackEntity.class.getDeclaredField("id");
            idField.setAccessible(true);
            if (entity.getId() == null) {
                idField.set(entity, ids.getAndIncrement());
                store.add(entity);
            }
            return entity;
        });
        lenient().when(trackRepository.findFirstByMediaSourceItemIdAndLanguageCodeAndChecksum(any(Long.class), any(), any()))
                .thenAnswer(inv -> store.stream()
                        .filter(t -> t.getMediaSourceItem() != null
                                && t.getMediaSourceItem().getId().equals(inv.getArgument(0))
                                && t.getLanguageCode().equals(inv.getArgument(1))
                                && t.getChecksum().equals(inv.getArgument(2)))
                        .findFirst());
        lenient().when(trackRepository.findByMediaSourceItemIdIn(any(Collection.class)))
                .thenAnswer(inv -> {
                    Collection<Long> idsArg = inv.getArgument(0);
                    return store.stream()
                            .filter(t -> t.getMediaSourceItem() != null && idsArg.contains(t.getMediaSourceItem().getId()))
                            .toList();
                });
        lenient().doAnswer(inv -> {
            store.removeAll((Collection<?>) inv.getArgument(0));
            return null;
        }).when(trackRepository).deleteAll(any(Collection.class));

        FileSystemSubtitleStorage storage = new FileSystemSubtitleStorage(storageDir.toString());
        storage.init();
        SidecarTrackRegistry registry = new SidecarTrackRegistry(itemRepository, trackRepository, storage);
        scanner = new SidecarSubtitleScanner(registry, new LibraryPathGuard(), new SidecarFileMatcher(), new SrtToVttConverter());
    }

    private void givenUnmatchedMovieFile() throws IOException {
        Files.write(libraryRoot.resolve("Movie.2020.mkv"), new byte[100]);
        item = MediaSourceItemEntity.pendingLocalFile(folder, "Movie.2020.mkv", 100L, Instant.now());
        setId(item, 7L);
    }

    private static void setId(Object entity, Long id) {
        try {
            Field field = entity.getClass().getDeclaredField("id");
            field.setAccessible(true);
            field.set(entity, id);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    @Test
    void registersSidecarsForUnmatchedFileAndIsIdempotentOnRescan() throws IOException {
        givenUnmatchedMovieFile();
        Files.write(libraryRoot.resolve("Movie.2020.en.srt"), SRT.getBytes(StandardCharsets.UTF_8));
        Files.write(libraryRoot.resolve("Movie.2020.srt"), SRT.getBytes(StandardCharsets.UTF_8));
        Files.write(libraryRoot.resolve("Movie.2020.notes.txt"), "ignore".getBytes(StandardCharsets.UTF_8));

        List<SubtitleTrackResponse> first = scanner.scanSidecar(7L, null);

        assertThat(first).hasSize(2);
        assertThat(first).extracting(SubtitleTrackResponse::languageCode).containsExactly("en", "und");
        assertThat(first).allSatisfy(track -> {
            assertThat(track.mediaSourceItemId()).isEqualTo(7L);
            assertThat(track.mediaItemId()).isNull();
            assertThat(track.episodeId()).isNull();
            assertThat(track.format()).isEqualTo("VTT");
            assertThat(track.sourceType()).isEqualTo("USER_UPLOAD");
            assertThat(track.label()).isEqualTo(track.originalFilename());
            assertThat(track.checksum()).hasSize(64);
        });

        List<SubtitleTrackResponse> second = scanner.scanSidecar(7L, null);

        assertThat(second).extracting(SubtitleTrackResponse::id)
                .containsExactlyElementsOf(first.stream().map(SubtitleTrackResponse::id).toList());
        verify(trackRepository, times(2)).saveAndFlush(any());
        try (Stream<Path> files = Files.list(storageDir)) {
            assertThat(files.count()).isEqualTo(2L);
        }
    }

    @Test
    void usesRequestedDefaultLanguageForSuffixlessSidecar() throws IOException {
        givenUnmatchedMovieFile();
        Files.write(libraryRoot.resolve("Movie.2020.srt"), SRT.getBytes(StandardCharsets.UTF_8));

        List<SubtitleTrackResponse> tracks = scanner.scanSidecar(7L, "ru");

        assertThat(tracks).hasSize(1);
        assertThat(tracks.get(0).languageCode()).isEqualTo("ru");
    }

    @Test
    void beforeItemsDeletedRemovesTracksAndStorageFiles() throws IOException {
        givenUnmatchedMovieFile();
        Files.write(libraryRoot.resolve("Movie.2020.en.srt"), SRT.getBytes(StandardCharsets.UTF_8));
        scanner.scanSidecar(7L, null);
        assertThat(store).hasSize(1);

        scanner.beforeItemsDeleted(List.of(7L));

        assertThat(store).isEmpty();
        try (Stream<Path> files = Files.list(storageDir)) {
            assertThat(files.count()).isZero();
        }
    }

    @Test
    void rejectsSidecarSymlinkPointingOutsideLibrary() throws IOException {
        givenUnmatchedMovieFile();
        Path outside = Files.write(tempDir.resolve("outside.srt"), SRT.getBytes(StandardCharsets.UTF_8));
        try {
            Files.createSymbolicLink(libraryRoot.resolve("Movie.2020.ru.srt"), outside);
        } catch (UnsupportedOperationException | SecurityException | IOException e) {
            return;
        }

        assertThatThrownBy(() -> scanner.scanSidecar(7L, null))
                .isInstanceOf(InvalidSubtitleException.class);
    }
}
