package com.ensub.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.ResourceRegion;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

class MediaStreamServiceTest {

    @TempDir
    Path tempDir;

    private Path libraryRoot;
    private MediaSourceItemRepository itemRepository;
    private MediaStreamService streamService;
    private MediaSourceEntity localSource;

    @BeforeEach
    void setUp() throws IOException {
        localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, MediaSourceEntity.LOCAL_NAME, "LOCAL");
        libraryRoot = Files.createDirectory(tempDir.resolve("library")).toRealPath();
        LibraryFolderEntity folder = new LibraryFolderEntity(localSource, libraryRoot.toString());
        itemRepository = mock(MediaSourceItemRepository.class);
        LibraryFolderRepository folderRepository = mock(LibraryFolderRepository.class);
        when(folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE))
                .thenReturn(List.of(folder));
        streamService = new MediaStreamService(itemRepository, folderRepository, new LibraryPathGuard());
    }

    private void registerFile(String localPath) throws IOException {
        Path file = libraryRoot.resolve(localPath);
        MediaSourceItemEntity item = MediaSourceItemEntity.pendingLocalFile(
                localSource, localPath, Files.size(file), Files.getLastModifiedTime(file).toInstant());
        when(itemRepository.findByIdAndMediaSourceCode(1L, MediaSourceEntity.LOCAL_CODE))
                .thenReturn(Optional.of(item));
    }

    @Test
    void suffixRangeReturnsLastBytes() throws IOException {
        Files.write(libraryRoot.resolve("video.mp4"), "0123456789".getBytes(StandardCharsets.UTF_8));
        registerFile("video.mp4");

        ResponseEntity<ResourceRegion> response = streamService.buildRangeResponse(1L, "bytes=-3");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.PARTIAL_CONTENT);
        ResourceRegion region = response.getBody();
        assertThat(region).isNotNull();
        assertThat(region.getPosition()).isEqualTo(7L);
        assertThat(region.getCount()).isEqualTo(3L);
        assertThat(response.getHeaders().getFirst("Accept-Ranges")).isEqualTo("bytes");
    }

    @Test
    void multiRangeIsCoalescedIntoSingleSpan() throws IOException {
        Files.write(libraryRoot.resolve("video.mp4"), "0123456789".getBytes(StandardCharsets.UTF_8));
        registerFile("video.mp4");

        ResponseEntity<ResourceRegion> response = streamService.buildRangeResponse(1L, "bytes=0-1,6-7");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.PARTIAL_CONTENT);
        ResourceRegion region = response.getBody();
        assertThat(region).isNotNull();
        assertThat(region.getPosition()).isEqualTo(0L);
        assertThat(region.getCount()).isEqualTo(8L);
    }

    @Test
    void malformedRangeReturns416() throws IOException {
        Files.write(libraryRoot.resolve("video.mp4"), "0123456789".getBytes(StandardCharsets.UTF_8));
        registerFile("video.mp4");

        ResponseEntity<ResourceRegion> response = streamService.buildRangeResponse(1L, "bytes=abc");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE);
        assertThat(response.getHeaders().getFirst("Content-Range")).isEqualTo("bytes */10");
        assertThat(response.getBody()).isNull();
    }

    @Test
    void emptyFileSupportsFullResponseAndRejectsRange() throws IOException {
        Files.write(libraryRoot.resolve("empty.mp4"), new byte[0]);
        registerFile("empty.mp4");

        ResponseEntity<Resource> full = streamService.buildFullResponse(1L);
        assertThat(full.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(full.getHeaders().getContentLength()).isZero();

        ResponseEntity<ResourceRegion> ranged = streamService.buildRangeResponse(1L, "bytes=0-0");
        assertThat(ranged.getStatusCode()).isEqualTo(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE);
        assertThat(ranged.getHeaders().getFirst("Content-Range")).isEqualTo("bytes */0");
    }

    @Test
    void poisonedLocalPathInDatabaseIsRejectedWith404() throws IOException {
        Files.write(tempDir.resolve("outside-secret.mp4"), new byte[5]);
        when(itemRepository.findByIdAndMediaSourceCode(1L, MediaSourceEntity.LOCAL_CODE))
                .thenReturn(Optional.of(MediaSourceItemEntity.pendingLocalFile(
                        localSource, "../outside-secret.mp4", 5L, null)));

        assertThatThrownBy(() -> streamService.buildFullResponse(1L))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> streamService.buildRangeResponse(1L, "bytes=0-1"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
