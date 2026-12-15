package com.ensub.subtitle.api;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.blankOrNullString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ensub.media.domain.EpisodeEntity;
import com.ensub.media.domain.MediaItemEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.EpisodeRepository;
import com.ensub.media.repository.MediaItemRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.domain.SubtitleTrackEntity;
import com.ensub.subtitle.repository.SubtitleTrackRepository;
import com.ensub.subtitle.service.FileSystemSubtitleStorage;
import com.ensub.subtitle.service.SidecarSubtitleScanner;
import com.ensub.subtitle.service.SidecarTrackRegistry;
import com.ensub.subtitle.service.SrtToVttConverter;
import com.ensub.subtitle.service.SubtitleTrackService;
import com.ensub.subtitle.service.SubtitleUploadValidator;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class SubtitleControllerTest {

    private static final byte[] SRT =
            "1\n00:00:01,000 --> 00:00:02,000\nHello\n".getBytes(StandardCharsets.UTF_8);

    @TempDir
    Path tempDir;

    private final List<SubtitleTrackEntity> store = new ArrayList<>();
    private SidecarSubtitleScanner sidecarScanner;
    private com.ensub.subtitle.service.SubtitleStorage storage;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() throws Exception {
        SubtitleTrackRepository trackRepository = mock(SubtitleTrackRepository.class);
        MediaItemRepository mediaItemRepository = mock(MediaItemRepository.class);
        EpisodeRepository episodeRepository = mock(EpisodeRepository.class);
        MediaSourceItemRepository itemRepository = mock(MediaSourceItemRepository.class);
        sidecarScanner = mock(SidecarSubtitleScanner.class);

        MediaItemEntity mediaItem = mock(MediaItemEntity.class);
        lenient().when(mediaItem.getId()).thenReturn(10L);
        lenient().when(mediaItemRepository.existsById(10L)).thenReturn(true);
        lenient().when(mediaItemRepository.findById(10L)).thenReturn(Optional.of(mediaItem));

        EpisodeEntity episode = mock(EpisodeEntity.class);
        lenient().when(episode.getId()).thenReturn(20L);
        lenient().when(episodeRepository.existsById(20L)).thenReturn(true);
        lenient().when(episodeRepository.findById(20L)).thenReturn(Optional.of(episode));

        MediaSourceEntity localSource = new MediaSourceEntity(MediaSourceEntity.LOCAL_CODE, "Local Library", "LOCAL");
        com.ensub.media.domain.LibraryFolderEntity folder =
                new com.ensub.media.domain.LibraryFolderEntity(localSource, tempDir.toRealPath().toString());
        MediaSourceItemEntity mediaSourceItem = MediaSourceItemEntity.pendingLocalFile(folder, "Movie.mkv", 10L, null);
        setId(mediaSourceItem, 7L);
        lenient().when(itemRepository.findDetailedByIdAndMediaSourceCode(7L, MediaSourceEntity.LOCAL_CODE))
                .thenReturn(Optional.of(mediaSourceItem));

        AtomicLong ids = new AtomicLong(1);
        lenient().when(trackRepository.saveAndFlush(any(SubtitleTrackEntity.class))).thenAnswer(inv -> {
            SubtitleTrackEntity entity = inv.getArgument(0);
            setId(entity, ids.getAndIncrement());
            setField(entity, "createdAt", Instant.now());
            store.add(entity);
            return entity;
        });
        lenient().when(trackRepository.findById(1L)).thenAnswer(inv -> store.stream()
                .filter(t -> t.getId().equals(1L))
                .findFirst());
        lenient().when(trackRepository.findByMediaItemIdOrderByIdAsc(10L))
                .thenAnswer(inv -> store.stream().filter(t -> t.getMediaItem() != null).toList());
        lenient().when(trackRepository.findByEpisodeIdOrderByIdAsc(20L))
                .thenAnswer(inv -> store.stream().filter(t -> t.getEpisode() != null).toList());
        lenient().when(trackRepository.findByMediaSourceItemIdOrderByIdAsc(7L))
                .thenAnswer(inv -> store.stream().filter(t -> t.getMediaSourceItem() != null).toList());
        lenient().doAnswer(inv -> {
            store.remove(inv.getArgument(0));
            return null;
        }).when(trackRepository).delete(any(SubtitleTrackEntity.class));

        storage = org.mockito.Mockito.spy(new FileSystemSubtitleStorage(tempDir.resolve("subs").toString()));
        ((FileSystemSubtitleStorage) storage).init();
        SidecarTrackRegistry sidecarRegistry = new SidecarTrackRegistry(itemRepository, trackRepository, storage);
        SubtitleTrackService trackService = new SubtitleTrackService(
                trackRepository,
                mediaItemRepository,
                episodeRepository,
                new SubtitleUploadValidator(),
                new SrtToVttConverter(),
                storage,
                sidecarRegistry);

        mockMvc = MockMvcBuilders.standaloneSetup(
                        new SubtitleController(trackService),
                        new LibrarySubtitleController(sidecarScanner, trackService))
                .setControllerAdvice(new SubtitleExceptionHandler())
                .build();
    }

    private static void setId(Object entity, Long id) throws Exception {
        setField(entity, "id", id);
    }

    private static void setField(Object entity, String name, Object value) throws Exception {
        Field field = entity.getClass().getDeclaredField(name);
        field.setAccessible(true);
        field.set(entity, value);
    }

    @Test
    void uploadListContentAndDeleteFlow() throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "Movie.en.srt", "application/octet-stream", SRT);

        mockMvc.perform(multipart("/api/subtitles/upload")
                        .file(file)
                        .param("mediaItemId", "10")
                        .param("languageCode", "en")
                        .param("label", "English"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/subtitles/1/content"))
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.mediaItemId").value(10))
                .andExpect(jsonPath("$.languageCode").value("en"))
                .andExpect(jsonPath("$.format").value("VTT"))
                .andExpect(jsonPath("$.sourceType").value("USER_UPLOAD"));

        String etag = mockMvc.perform(get("/api/subtitles/1/content"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "private"))
                .andExpect(header().string("ETag", not(blankOrNullString())))
                .andExpect(content().contentType("text/vtt;charset=UTF-8"))
                .andExpect(content().string("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHello\n"))
                .andReturn().getResponse().getHeader("ETag");

        org.mockito.Mockito.clearInvocations(storage);
        mockMvc.perform(get("/api/subtitles/1/content").header(HttpHeaders.IF_NONE_MATCH, etag))
                .andExpect(status().isNotModified())
                .andExpect(header().string("Cache-Control", "private"))
                .andExpect(header().string("ETag", etag))
                .andExpect(content().string(""));
        org.mockito.Mockito.verify(storage, org.mockito.Mockito.never()).load(any());

        mockMvc.perform(get("/api/subtitles/1/content").header(HttpHeaders.IF_NONE_MATCH, "\"other\""))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/media-items/10/subtitles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1));

        mockMvc.perform(delete("/api/subtitles/1"))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/subtitles/1/content"))
                .andExpect(status().isNotFound());
    }

    @Test
    void uploadRejectsMissingTargetAndBadExtension() throws Exception {
        mockMvc.perform(multipart("/api/subtitles/upload")
                        .file(new MockMultipartFile("file", "Movie.srt", "application/octet-stream", SRT))
                        .param("languageCode", "en"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(multipart("/api/subtitles/upload")
                        .file(new MockMultipartFile("file", "Movie.txt", "text/plain", SRT))
                        .param("mediaItemId", "10")
                        .param("languageCode", "en"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sidecarEndpointsListAndScanTracksForMediaSourceItem() throws Exception {
        SubtitleTrackEntity track = SubtitleTrackEntity.sidecarUpload(
                null, "en", "Movie.en.srt", "key.vtt", "Movie.en.srt", "abc");
        SubtitleTrackResponse response = new SubtitleTrackResponse(
                5L, null, null, 7L, "en", "Movie.en.srt", "VTT", "Movie.en.srt", "USER_UPLOAD", null, "abc", false, Instant.now());
        when(sidecarScanner.scanSidecar(7L, "en")).thenReturn(List.of(response));

        mockMvc.perform(post("/api/library/files/7/subtitles/scan-sidecar").param("language", "en"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(5))
                .andExpect(jsonPath("$[0].mediaSourceItemId").value(7))
                .andExpect(jsonPath("$[0].languageCode").value("en"));

        mockMvc.perform(get("/api/library/files/7/subtitles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
        org.assertj.core.api.Assertions.assertThat(track).isNotNull();
    }
}
