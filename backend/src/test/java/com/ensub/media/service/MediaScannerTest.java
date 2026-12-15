package com.ensub.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MatchStatus;
import com.ensub.media.domain.MediaItemEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.io.IOException;
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.beans.factory.ObjectProvider;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MediaScannerTest {

    @Mock
    private LibraryFolderRepository folderRepository;

    @Mock
    private MediaSourceItemRepository itemRepository;

    @Mock
    private MediaSourceItemsDeletionListener deletionListener;

    @Mock
    private MediaItemSidecarIndexer sidecarIndexer;

    @Mock
    private ObjectProvider<MediaItemSidecarIndexer> sidecarIndexerProvider;

    @TempDir
    Path tempDir;

    private final List<MediaSourceItemEntity> store = new ArrayList<>();
    private MediaSourceEntity localSource;
    private LibraryFolderEntity folder;
    private MediaScanner scanner;

    @BeforeEach
    void setUp() throws Exception {
        localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, MediaSourceEntity.LOCAL_NAME, "LOCAL");
        setId(localSource, 1L);
        folder = new LibraryFolderEntity(localSource, tempDir.toRealPath().toString());
        setId(folder, 1L);

        MediaScanReconciler reconciler = new MediaScanReconciler(folderRepository, itemRepository, List.of(deletionListener));
        scanner = new MediaScanner(new LibraryFileWalker(), reconciler, sidecarIndexerProvider);

        when(folderRepository.findWithSourceById(1L)).thenReturn(Optional.of(folder));
        when(folderRepository.findById(1L)).thenReturn(Optional.of(folder));
        when(itemRepository.findByLibraryFolderId(1L))
                .thenAnswer(invocation -> store.stream().filter(i -> i.getLibraryFolder() == folder).toList());
        when(itemRepository.saveAll(any())).thenAnswer(invocation -> {
            List<MediaSourceItemEntity> items = invocation.getArgument(0);
            AtomicLong ids = new AtomicLong(100);
            for (MediaSourceItemEntity item : items) {
                if (!store.contains(item)) {
                    if (item.getId() == null) {
                        setId(item, ids.getAndIncrement());
                    }
                    store.add(item);
                }
            }
            return items;
        });
        doAnswer(invocation -> {
            List<MediaSourceItemEntity> items = invocation.getArgument(0);
            store.removeAll(items);
            return null;
        }).when(itemRepository).deleteAll(any());
        doAnswer(invocation -> {
            Consumer<MediaItemSidecarIndexer> consumer = invocation.getArgument(0);
            consumer.accept(sidecarIndexer);
            return null;
        }).when(sidecarIndexerProvider).ifAvailable(any());
    }

    private static void setId(Object entity, Long id) throws Exception {
        Field field = entity.getClass().getDeclaredField("id");
        field.setAccessible(true);
        field.set(entity, id);
    }

    @Test
    void initialScanIndexesOnlyVideoFilesAsPendingAndTriggersSidecarIndexing() throws IOException {
        Files.write(tempDir.resolve("a.mp4"), new byte[10]);
        Files.write(tempDir.resolve("b.mkv"), new byte[20]);
        Files.write(tempDir.resolve("a.srt"), new byte[5]);
        Files.write(tempDir.resolve("notes.txt"), new byte[5]);

        ScanResult result = scanner.scanFolder(1L);

        assertThat(result).isEqualTo(new ScanResult(2, 2, 0, 0));
        assertThat(folder.getLastScannedAt()).isNotNull();
        assertThat(store).hasSize(2);
        assertThat(store).allSatisfy(item -> {
            assertThat(item.getMatchStatus()).isEqualTo(MatchStatus.PENDING);
            assertThat(item.getMediaSource()).isSameAs(localSource);
            assertThat(item.getLibraryFolder()).isSameAs(folder);
        });
        assertThat(store).extracting(MediaSourceItemEntity::getLocalPath)
                .containsExactlyInAnyOrder("a.mp4", "b.mkv");
        for (MediaSourceItemEntity item : store) {
            verify(sidecarIndexer).indexSidecars(item.getId());
        }
    }

    @Test
    void rescanWithoutChangesKeepsConfirmedMatchUntouched() throws IOException {
        Files.write(tempDir.resolve("a.mp4"), new byte[10]);
        scanner.scanFolder(folder);
        MediaSourceItemEntity item = store.get(0);
        MediaItemEntity mediaItem = mock(MediaItemEntity.class);
        item.confirmMatch(mediaItem, null);

        ScanResult result = scanner.scanFolder(folder);

        assertThat(result).isEqualTo(new ScanResult(1, 0, 0, 0));
        assertThat(item.getMatchStatus()).isEqualTo(MatchStatus.CONFIRMED);
        assertThat(item.getMediaItem()).isSameAs(mediaItem);
        verify(itemRepository, never()).deleteAll(any());
    }

    @Test
    void changedFileUpdatesMetadataAndInvalidatesConfirmedMatch() throws IOException {
        Path video = Files.write(tempDir.resolve("a.mp4"), new byte[10]);
        scanner.scanFolder(folder);
        MediaSourceItemEntity item = store.get(0);
        item.confirmMatch(mock(MediaItemEntity.class), null);

        Files.write(video, new byte[25]);
        Instant newMtime = Instant.now().plusSeconds(60);
        Files.setLastModifiedTime(video, FileTime.from(newMtime));

        ScanResult result = scanner.scanFolder(folder);

        assertThat(result).isEqualTo(new ScanResult(1, 0, 1, 0));
        assertThat(item.getFileSize()).isEqualTo(25L);
        assertThat(item.getFileModifiedAt()).isEqualTo(newMtime.truncatedTo(java.time.temporal.ChronoUnit.MICROS));
        assertThat(item.getMatchStatus()).isEqualTo(MatchStatus.PENDING);
        assertThat(item.getMediaItem()).isNull();
    }

    @Test
    void deletedFilesCountAsMissingAndNotifyListenerOnlyForUnconfirmed() throws IOException {
        Path pendingVideo = Files.write(tempDir.resolve("pending.mp4"), new byte[10]);
        Path confirmedVideo = Files.write(tempDir.resolve("confirmed.mkv"), new byte[20]);
        scanner.scanFolder(folder);
        MediaSourceItemEntity pending = store.stream()
                .filter(item -> "pending.mp4".equals(item.getLocalPath()))
                .findFirst()
                .orElseThrow();
        MediaSourceItemEntity confirmed = store.stream()
                .filter(item -> "confirmed.mkv".equals(item.getLocalPath()))
                .findFirst()
                .orElseThrow();
        MediaItemEntity mediaItem = mock(MediaItemEntity.class);
        confirmed.confirmMatch(mediaItem, null);

        Files.delete(pendingVideo);
        Files.delete(confirmedVideo);

        ScanResult result = scanner.scanFolder(folder);

        assertThat(result).isEqualTo(new ScanResult(0, 0, 0, 2));
        assertThat(store).containsExactly(confirmed);
        assertThat(confirmed.getMatchStatus()).isEqualTo(MatchStatus.CONFIRMED);
        assertThat(confirmed.getMediaItem()).isSameAs(mediaItem);
        verify(deletionListener).beforeItemsDeleted(List.of(pending.getId()));
    }

    @Test
    void rescanDoesNotInvalidateConfirmedWhenTimestampHasSubMicrosecondPrecision() throws Exception {
        Path video = Files.write(tempDir.resolve("a.mp4"), new byte[10]);
        Instant ntfsMtime = Instant.ofEpochSecond(1_800_000_000L, 123_456_789L);
        Files.setLastModifiedTime(video, FileTime.from(ntfsMtime));

        scanner.scanFolder(folder);
        MediaSourceItemEntity item = store.get(0);
        assertThat(item.getFileModifiedAt().getNano() % 1000).isZero();

        Field mtimeField = MediaSourceItemEntity.class.getDeclaredField("fileModifiedAt");
        mtimeField.setAccessible(true);
        mtimeField.set(item, Instant.ofEpochSecond(1_800_000_000L, 123_456_700L));
        item.confirmMatch(mock(MediaItemEntity.class), null);

        ScanResult result = scanner.scanFolder(folder);

        assertThat(result).isEqualTo(new ScanResult(1, 0, 0, 0));
        assertThat(item.getMatchStatus()).isEqualTo(MatchStatus.CONFIRMED);
    }

    @Test
    void identicalRelativePathsInDifferentFoldersAreTrackedSeparately() throws Exception {
        Files.write(tempDir.resolve("same.mp4"), new byte[10]);
        LibraryFolderEntity otherFolder = new LibraryFolderEntity(localSource, tempDir.resolve("other").toString());
        setId(otherFolder, 2L);
        MediaSourceItemEntity otherItem = MediaSourceItemEntity.pendingLocalFile(otherFolder, "same.mp4", 99L, Instant.now());
        setId(otherItem, 55L);
        store.add(otherItem);

        ScanResult result = scanner.scanFolder(folder);

        assertThat(result).isEqualTo(new ScanResult(1, 1, 0, 0));
        assertThat(store).hasSize(2);
        assertThat(otherItem.getFileSize()).isEqualTo(99L);
    }
}
