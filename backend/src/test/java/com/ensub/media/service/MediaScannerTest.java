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
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MediaScannerTest {

    @Mock
    private LibraryFolderRepository folderRepository;

    @Mock
    private MediaSourceItemRepository itemRepository;

    @TempDir
    Path tempDir;

    private final List<MediaSourceItemEntity> store = new ArrayList<>();
    private MediaSourceEntity localSource;
    private LibraryFolderEntity folder;
    private MediaScanner scanner;

    @BeforeEach
    void setUp() throws IOException {
        localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, MediaSourceEntity.LOCAL_NAME, "LOCAL");
        folder = new LibraryFolderEntity(localSource, tempDir.toRealPath().toString());
        scanner = new MediaScanner(new LibraryFileWalker(), new LibraryPathGuard(), folderRepository, itemRepository);

        when(folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE))
                .thenReturn(List.of(folder));
        when(itemRepository.findByMediaSourceCode(MediaSourceEntity.LOCAL_CODE))
                .thenAnswer(invocation -> new ArrayList<>(store));
        when(itemRepository.saveAll(any())).thenAnswer(invocation -> {
            List<MediaSourceItemEntity> items = invocation.getArgument(0);
            for (MediaSourceItemEntity item : items) {
                if (!store.contains(item)) {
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
    }

    @Test
    void initialScanIndexesOnlyVideoFilesAsPending() throws IOException {
        Files.write(tempDir.resolve("a.mp4"), new byte[10]);
        Files.write(tempDir.resolve("b.mkv"), new byte[20]);
        Files.write(tempDir.resolve("a.srt"), new byte[5]);
        Files.write(tempDir.resolve("notes.txt"), new byte[5]);

        ScanResult result = scanner.scanFolder(folder);

        assertThat(result).isEqualTo(new ScanResult(2, 2, 0, 0));
        assertThat(folder.getLastScannedAt()).isNotNull();
        assertThat(store).hasSize(2);
        assertThat(store).allSatisfy(item -> {
            assertThat(item.getMatchStatus()).isEqualTo(MatchStatus.PENDING);
            assertThat(item.getMediaSource()).isSameAs(localSource);
        });
        assertThat(store).extracting(MediaSourceItemEntity::getLocalPath)
                .containsExactlyInAnyOrder("a.mp4", "b.mkv");
    }

    @Test
    void rescanWithoutChangesKeepsConfirmedMatchUntouched() throws IOException {
        Path video = Files.write(tempDir.resolve("a.mp4"), new byte[10]);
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
        assertThat(item.getFileModifiedAt()).isEqualTo(newMtime);
        assertThat(item.getMatchStatus()).isEqualTo(MatchStatus.PENDING);
        assertThat(item.getMediaItem()).isNull();
    }

    @Test
    void deletedFilesCountAsMissingAndOnlyUnconfirmedAreRemoved() throws IOException {
        Path pendingVideo = Files.write(tempDir.resolve("pending.mp4"), new byte[10]);
        Path confirmedVideo = Files.write(tempDir.resolve("confirmed.mkv"), new byte[20]);
        scanner.scanFolder(folder);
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
    }
}
