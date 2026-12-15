package com.ensub.subtitle.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.media.service.LibraryPathGuard;
import com.ensub.subtitle.domain.SubtitleTrackEntity;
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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class SidecarTrackRegistryTest {

    private static final String SRT = "1\n00:00:01,000 --> 00:00:02,000\nHi\n";

    @TempDir
    Path tempDir;

    private Path libraryRoot;
    private Path storageDir;
    private SidecarTrackRegistry registry;
    private SidecarSubtitleScanner scanner;
    private LibraryFolderEntity folder;
    private final List<SubtitleTrackEntity> store = new ArrayList<>();

    @BeforeEach
    void setUp() throws Exception {
        MediaSourceEntity localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, "Local Library", "LOCAL");
        libraryRoot = Files.createDirectory(tempDir.resolve("library")).toRealPath();
        storageDir = tempDir.resolve("storage");
        folder = new LibraryFolderEntity(localSource, libraryRoot.toString());
        setId(folder, 1L);

        MediaSourceItemRepository itemRepository = mock(MediaSourceItemRepository.class);
        com.ensub.subtitle.repository.SubtitleTrackRepository trackRepository =
                mock(com.ensub.subtitle.repository.SubtitleTrackRepository.class);

        when(itemRepository.findByLibraryFolderId(1L)).thenAnswer(inv -> List.copyOf(items));
        lenient().when(itemRepository.findDetailedByIdAndMediaSourceCode(any(Long.class), any()))
                .thenAnswer(inv -> items.stream()
                        .filter(i -> i.getId().equals(inv.getArgument(0)))
                        .findFirst());
        AtomicLong ids = new AtomicLong(1);
        lenient().when(trackRepository.saveAndFlush(any(SubtitleTrackEntity.class))).thenAnswer(inv -> {
            SubtitleTrackEntity entity = inv.getArgument(0);
            setId(entity, ids.getAndIncrement());
            store.add(entity);
            return entity;
        });
        lenient().when(trackRepository.findFirstByMediaSourceItemIdAndLanguageCodeAndChecksum(any(Long.class), any(), any()))
                .thenReturn(Optional.empty());
        lenient().when(trackRepository.findByMediaSourceItemIdIn(any(Collection.class)))
                .thenAnswer(inv -> {
                    Collection<Long> idSet = inv.getArgument(0);
                    return store.stream().filter(t -> idSet.contains(t.getMediaSourceItem().getId())).toList();
                });
        lenient().doAnswer(inv -> {
            store.removeAll((Collection<?>) inv.getArgument(0));
            return null;
        }).when(trackRepository).deleteAll(any(Collection.class));

        FileSystemSubtitleStorage storage = new FileSystemSubtitleStorage(storageDir.toString());
        storage.init();
        registry = new SidecarTrackRegistry(itemRepository, trackRepository, storage);
        scanner = new SidecarSubtitleScanner(registry, new LibraryPathGuard(), new SidecarFileMatcher(), new SrtToVttConverter());
    }

    private final List<MediaSourceItemEntity> items = new ArrayList<>();

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    private MediaSourceItemEntity addVideo(String localPath) throws Exception {
        Path file = libraryRoot.resolve(localPath);
        Files.createDirectories(file.getParent());
        Files.write(file, new byte[10]);
        MediaSourceItemEntity item = MediaSourceItemEntity.pendingLocalFile(
                folder, localPath, 10L, Instant.now());
        setId(item, (long) (items.size() + 1));
        items.add(item);
        return item;
    }

    private static void setId(Object entity, Long id) throws Exception {
        Field field = entity.getClass().getDeclaredField("id");
        field.setAccessible(true);
        field.set(entity, id);
    }

    @Test
    void uploadedSubtitleTriggersSidecarIndexingOnlyForMatchingSiblingVideo() throws Exception {
        MediaSourceItemEntity movie = addVideo("Movie.2020.mkv");
        addVideo("Other.2020.mkv");
        Files.write(libraryRoot.resolve("Movie.2020.ru.srt"), SRT.getBytes(StandardCharsets.UTF_8));

        Long matchedId = scanner.indexSidecarsForUploadedSubtitle(1L, "Movie.2020.ru.srt");

        assertThat(matchedId).isEqualTo(movie.getId());
        assertThat(store).hasSize(1);
        assertThat(store.get(0).getMediaSourceItem()).isSameAs(movie);
        assertThat(store.get(0).getLanguageCode()).isEqualTo("ru");
    }

    @Test
    void deleteByMediaSourceItemIdsDefersStorageDeletionUntilAfterCommit() throws Exception {
        MediaSourceItemEntity movie = addVideo("Movie.2020.mkv");
        Path srt = libraryRoot.resolve("Movie.2020.en.srt");
        Files.write(srt, SRT.getBytes(StandardCharsets.UTF_8));
        scanner.scanSidecar(movie.getId(), null);
        assertThat(store).hasSize(1);
        try (var files = Files.list(storageDir)) {
            assertThat(files.count()).isEqualTo(1L);
        }

        TransactionSynchronizationManager.initSynchronization();
        registry.deleteByMediaSourceItemIds(List.of(movie.getId()));

        assertThat(store).isEmpty();
        try (var files = Files.list(storageDir)) {
            assertThat(files.count()).isEqualTo(1L);
        }

        for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCommit();
        }
        try (var files = Files.list(storageDir)) {
            assertThat(files.count()).isZero();
        }
    }

    @Test
    void rollbackDoesNotDeleteStorageFiles() throws Exception {
        MediaSourceItemEntity movie = addVideo("Movie.2020.mkv");
        Files.write(libraryRoot.resolve("Movie.2020.en.srt"), SRT.getBytes(StandardCharsets.UTF_8));
        scanner.scanSidecar(movie.getId(), null);

        TransactionSynchronizationManager.initSynchronization();
        registry.deleteByMediaSourceItemIds(List.of(movie.getId()));
        for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
        }

        try (var files = Files.list(storageDir)) {
            assertThat(files.count()).isEqualTo(1L);
        }
    }
}
