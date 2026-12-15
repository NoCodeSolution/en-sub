package com.ensub.media.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.media.repository.MediaSourceRepository;
import com.ensub.media.service.LibraryFolderService;
import com.ensub.media.service.LibraryPathGuard;
import com.ensub.media.service.LibraryUploadService;
import com.ensub.media.service.MediaFileService;
import com.ensub.media.service.MediaScanReconciler;
import com.ensub.media.service.MediaScanner;
import com.ensub.media.service.MediaStreamService;
import com.ensub.media.service.ScanResult;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.converter.ByteArrayHttpMessageConverter;
import org.springframework.http.converter.ResourceHttpMessageConverter;
import org.springframework.http.converter.ResourceRegionHttpMessageConverter;
import org.springframework.http.converter.StringHttpMessageConverter;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.http.converter.support.AllEncompassingFormHttpMessageConverter;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.util.unit.DataSize;

class LibraryControllerTest {

    private LibraryFolderRepository folderRepository;
    private MediaSourceItemRepository itemRepository;
    private MediaScanner mediaScanner;
    private MockMvc mockMvc;

    @TempDir
    Path tempDir;

    @TempDir
    Path otherTempDir;

    private LibraryFolderEntity folder;
    private MediaSourceItemEntity item;

    @BeforeEach
    void setUp() throws Exception {
        MediaSourceEntity localSource =
                new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, MediaSourceEntity.LOCAL_NAME, "LOCAL");
        setId(localSource, 1L);
        folder = new LibraryFolderEntity(localSource, tempDir.toRealPath().toString());
        setId(folder, 1L);
        Path videoFile =
                Files.write(tempDir.resolve("video.mp4"), "0123456789".getBytes(StandardCharsets.UTF_8));
        item = MediaSourceItemEntity.pendingLocalFile(
                folder, "video.mp4", 10L, Files.getLastModifiedTime(videoFile).toInstant());
        setId(item, 7L);

        folderRepository = mock(LibraryFolderRepository.class);
        itemRepository = mock(MediaSourceItemRepository.class);
        MediaSourceRepository sourceRepository = mock(MediaSourceRepository.class);
        mediaScanner = mock(MediaScanner.class);
        MediaScanReconciler reconciler = mock(MediaScanReconciler.class);
        LibraryPathGuard pathGuard = new LibraryPathGuard();

        lenient().when(sourceRepository.findByCode(MediaSourceEntity.LOCAL_CODE)).thenReturn(Optional.of(localSource));
        lenient().when(folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE))
                .thenReturn(List.of(folder));
        lenient().when(folderRepository.findById(1L)).thenReturn(Optional.of(folder));
        lenient().when(folderRepository.findWithSourceById(1L)).thenReturn(Optional.of(folder));
        lenient().when(folderRepository.existsByMediaSourceIdAndPath(anyLong(), any())).thenReturn(false);
        lenient().when(folderRepository.save(any(LibraryFolderEntity.class))).thenAnswer(inv -> {
            LibraryFolderEntity entity = inv.getArgument(0);
            if (entity.getId() == null) {
                setId(entity, 2L);
            }
            return entity;
        });
        lenient().when(itemRepository.findByLibraryFolderId(1L)).thenReturn(List.of(item));
        lenient().when(itemRepository.findDetailedByIdAndMediaSourceCode(7L, MediaSourceEntity.LOCAL_CODE))
                .thenReturn(Optional.of(item));
        lenient().when(itemRepository.findByMediaSourceCodeOrderByIdAsc(eq(MediaSourceEntity.LOCAL_CODE), any(PageRequest.class)))
                .thenAnswer(inv -> new PageImpl<>(List.of(item), inv.getArgument(1), 1));
        lenient().when(mediaScanner.scanFolder(1L)).thenReturn(new ScanResult(1, 1, 0, 0));
        lenient().when(reconciler.registerUploadedFile(anyLong(), any(), anyLong(), any()))
                .thenAnswer(inv -> {
                    MediaSourceItemEntity uploaded = MediaSourceItemEntity.pendingLocalFile(
                            folder, inv.getArgument(1), inv.getArgument(2), inv.getArgument(3));
                    setId(uploaded, 9L);
                    return uploaded;
                });

        LibraryUploadService uploadService = new LibraryUploadService(
                folderRepository, pathGuard, reconciler, mediaScanner, DataSize.ofGigabytes(20), DataSize.ofBytes(2));
        LibraryController controller = new LibraryController(
                new LibraryFolderService(folderRepository, sourceRepository, itemRepository, pathGuard, mediaScanner, reconciler),
                new MediaFileService(itemRepository),
                new MediaStreamService(itemRepository, pathGuard),
                uploadService);
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new MediaExceptionHandler())
                .setMessageConverters(
                        new ByteArrayHttpMessageConverter(),
                        new StringHttpMessageConverter(StandardCharsets.UTF_8),
                        new ResourceHttpMessageConverter(),
                        new ResourceRegionHttpMessageConverter(),
                        new AllEncompassingFormHttpMessageConverter(),
                        new MappingJackson2HttpMessageConverter())
                .build();
    }

    private static void setId(Object entity, Long id) throws Exception {
        Field field = entity.getClass().getDeclaredField("id");
        field.setAccessible(true);
        field.set(entity, id);
    }

    @Test
    void folderEndpointsFollowContract() throws Exception {
        mockMvc.perform(get("/api/library/folders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].path").value(tempDir.toRealPath().toString()));

        mockMvc.perform(post("/api/library/folders")
                        .contentType("application/json")
                        .content("{\"path\":\"" + tempDir.toRealPath().toString().replace("\\", "\\\\") + "\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/library/folders")
                        .contentType("application/json")
                        .content("{\"path\":\"" + otherTempDir.toRealPath().toString().replace("\\", "\\\\") + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/library/folders/2"))
                .andExpect(jsonPath("$.id").value(2));

        mockMvc.perform(post("/api/library/folders")
                        .contentType("application/json")
                        .content("{\"path\":\"\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/library/folders/1/scan"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.found").value(1))
                .andExpect(jsonPath("$.added").value(1))
                .andExpect(jsonPath("$.updated").value(0))
                .andExpect(jsonPath("$.missing").value(0));

        mockMvc.perform(delete("/api/library/folders/1"))
                .andExpect(status().isNoContent());
        verify(folderRepository).delete(folder);
    }

    @Test
    void uploadEndpointStoresVideoInSubdirAndValidatesInput() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "Uploaded.mp4", "video/mp4", "abc".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/library/upload")
                        .file(file)
                        .param("folderId", "1")
                        .param("subdir", "Movies"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/library/files/9/stream"))
                .andExpect(jsonPath("$.fileId").value(9))
                .andExpect(jsonPath("$.fileType").value("VIDEO"))
                .andExpect(jsonPath("$.localPath").value("Movies/Uploaded.mp4"));
        org.assertj.core.api.Assertions.assertThat(tempDir.resolve("Movies/Uploaded.mp4")).exists();

        mockMvc.perform(multipart("/api/library/upload")
                        .file(file)
                        .param("folderId", "1")
                        .param("subdir", "../escape"))
                .andExpect(status().isBadRequest());

        MockMultipartFile txt = new MockMultipartFile("file", "a.txt", "text/plain", "abc".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/library/upload")
                        .file(txt)
                        .param("folderId", "1"))
                .andExpect(status().isBadRequest());

        MockMultipartFile bigSrt = new MockMultipartFile("file", "a.srt", "text/plain", "toolong".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/library/upload")
                        .file(bigSrt)
                        .param("folderId", "1"))
                .andExpect(status().isPayloadTooLarge());
    }

    @Test
    void filesEndpointReturnsPageAndEnforcesPageSizeLimit() throws Exception {
        mockMvc.perform(get("/api/library/files?page=0&size=20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(7))
                .andExpect(jsonPath("$.content[0].localPath").value("video.mp4"))
                .andExpect(jsonPath("$.content[0].size").value(10))
                .andExpect(jsonPath("$.content[0].matchStatus").value("PENDING"))
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(get("/api/library/files?page=0&size=101"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/library/files?page=-1&size=20"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void streamWithoutRangeReturnsFullContentWithAcceptRanges() throws Exception {
        mockMvc.perform(get("/api/library/files/7/stream"))
                .andExpect(status().isOk())
                .andExpect(header().string("Accept-Ranges", "bytes"))
                .andExpect(header().string("Content-Length", "10"))
                .andExpect(content().string("0123456789"));
    }

    @Test
    void streamWithRangeReturns206AndContentRange() throws Exception {
        mockMvc.perform(get("/api/library/files/7/stream").header(HttpHeaders.RANGE, "bytes=2-5"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Accept-Ranges", "bytes"))
                .andExpect(header().string("Content-Range", "bytes 2-5/10"))
                .andExpect(header().string("Content-Length", "4"))
                .andExpect(content().string("2345"));

        mockMvc.perform(get("/api/library/files/7/stream").header(HttpHeaders.RANGE, "bytes=7-"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes 7-9/10"))
                .andExpect(content().string("789"));
    }

    @Test
    void unsatisfiableEmptyAndDisjointRangesReturn416() throws Exception {
        for (String range : List.of("bytes=50-60", "", "bytes=", "bytes=0-1,6-7")) {
            mockMvc.perform(get("/api/library/files/7/stream").header(HttpHeaders.RANGE, range))
                    .andExpect(status().isRequestedRangeNotSatisfiable())
                    .andExpect(header().string("Content-Range", "bytes */10"));
        }
    }

    @Test
    void unknownFileReturns404() throws Exception {
        mockMvc.perform(get("/api/library/files/999/stream"))
                .andExpect(status().isNotFound());
    }
}
