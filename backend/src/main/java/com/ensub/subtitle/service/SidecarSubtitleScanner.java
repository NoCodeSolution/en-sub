package com.ensub.subtitle.service;

import com.ensub.media.domain.EpisodeEntity;
import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaItemEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.media.service.LibraryFileWalker;
import com.ensub.media.service.LibraryPathGuard;
import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.domain.SubtitleTrackEntity;
import com.ensub.subtitle.exception.InvalidSubtitleException;
import com.ensub.subtitle.exception.SubtitleConflictException;
import com.ensub.subtitle.exception.SubtitleNotFoundException;
import com.ensub.subtitle.repository.SubtitleTrackRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SidecarSubtitleScanner {

    private static final Logger log = LoggerFactory.getLogger(SidecarSubtitleScanner.class);

    private final MediaSourceItemRepository itemRepository;
    private final LibraryFolderRepository folderRepository;
    private final LibraryPathGuard pathGuard;
    private final SidecarFileMatcher sidecarMatcher;
    private final SrtToVttConverter converter;
    private final SubtitleStorage storage;
    private final SubtitleTrackRepository trackRepository;

    public SidecarSubtitleScanner(
            MediaSourceItemRepository itemRepository,
            LibraryFolderRepository folderRepository,
            LibraryPathGuard pathGuard,
            SidecarFileMatcher sidecarMatcher,
            SrtToVttConverter converter,
            SubtitleStorage storage,
            SubtitleTrackRepository trackRepository) {
        this.itemRepository = itemRepository;
        this.folderRepository = folderRepository;
        this.pathGuard = pathGuard;
        this.sidecarMatcher = sidecarMatcher;
        this.converter = converter;
        this.storage = storage;
        this.trackRepository = trackRepository;
    }

    @Transactional
    public List<SubtitleTrackResponse> scanSidecar(long fileId, String defaultLanguage) {
        MediaSourceItemEntity item = itemRepository.findByIdAndMediaSourceCode(fileId, MediaSourceEntity.LOCAL_CODE)
                .orElseThrow(() -> new SubtitleNotFoundException("Media file not found: " + fileId));

        MediaItemEntity mediaItem = item.getMediaItem();
        EpisodeEntity episode = item.getEpisode();
        if ((mediaItem == null) == (episode == null)) {
            throw new SubtitleConflictException(
                    "Media file must be matched to a movie or episode before scanning sidecar subtitles");
        }
        String normalizedDefault = defaultLanguage == null || defaultLanguage.isBlank()
                ? null
                : SubtitleLanguages.normalizeAndValidate(defaultLanguage);

        LocatedVideo video = locateVideo(item);
        Path videoDir = video.videoFile().getParent();
        if (videoDir == null) {
            throw new SubtitleNotFoundException("Media file has no parent directory");
        }
        String videoName = video.videoFile().getFileName().toString();

        List<Path> candidates = listSidecarCandidates(videoDir, videoName, normalizedDefault);
        List<SubtitleTrackResponse> registered = new ArrayList<>();
        for (Path candidate : candidates) {
            String fileName = candidate.getFileName().toString();
            String language = sidecarMatcher.matchLanguage(videoName, fileName, normalizedDefault)
                    .orElseThrow();
            String relativePath = LibraryFileWalker.toLocalPath(video.folderRoot(), candidate);
            Path safeFile = pathGuard.resolveFileInside(video.folderRoot(), relativePath)
                    .orElseThrow(() -> new InvalidSubtitleException(
                            "Sidecar file is unreadable or outside library folders: " + fileName));

            final byte[] rawBytes;
            try {
                long size = Files.size(safeFile);
                if (size <= 0 || size > SubtitleUploadValidator.MAX_FILE_SIZE_BYTES) {
                    throw new InvalidSubtitleException("Sidecar file is empty or exceeds 10 MB: " + fileName);
                }
                rawBytes = Files.readAllBytes(safeFile);
            } catch (IOException e) {
                throw new InvalidSubtitleException("Failed to read sidecar file: " + fileName, e);
            }

            byte[] vttBytes = converter.toWebVtt(fileName, rawBytes);
            String checksum = Checksums.sha256Hex(vttBytes);
            Optional<SubtitleTrackEntity> existing = mediaItem != null
                    ? trackRepository.findFirstByMediaItemIdAndLanguageCodeAndChecksum(
                            mediaItem.getId(), language, checksum)
                    : trackRepository.findFirstByEpisodeIdAndLanguageCodeAndChecksum(
                            episode.getId(), language, checksum);
            if (existing.isPresent()) {
                registered.add(SubtitleTrackResponse.from(existing.get()));
                continue;
            }

            String storageKey = storage.save(vttBytes);
            try {
                String label = fileName.length() <= SubtitleUploadValidator.MAX_LABEL_LENGTH
                        ? fileName
                        : fileName.substring(0, SubtitleUploadValidator.MAX_LABEL_LENGTH);
                SubtitleTrackEntity saved = trackRepository.save(SubtitleTrackEntity.userUpload(
                        mediaItem, episode, language, label, storageKey, fileName, checksum));
                registered.add(SubtitleTrackResponse.from(saved));
            } catch (RuntimeException e) {
                storage.delete(storageKey);
                throw e;
            }
        }
        log.debug("Sidecar scan for media file {} registered/resolved {} tracks", fileId, registered.size());
        return registered;
    }

    private LocatedVideo locateVideo(MediaSourceItemEntity item) {
        return folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE).stream()
                .filter(LibraryFolderEntity::isEnabled)
                .map(folder -> {
                    Path root = Path.of(folder.getPath());
                    return pathGuard.resolveFileInside(root, item.getLocalPath())
                            .map(videoFile -> new LocatedVideo(root, videoFile));
                })
                .flatMap(Optional::stream)
                .findFirst()
                .orElseThrow(() -> new SubtitleNotFoundException("Media file is missing or outside library folders"));
    }

    private List<Path> listSidecarCandidates(Path videoDir, String videoName, String defaultLanguage) {
        try (Stream<Path> entries = Files.list(videoDir)) {
            return entries.filter(entry -> sidecarMatcher
                            .matchLanguage(videoName, entry.getFileName().toString(), defaultLanguage)
                            .isPresent())
                    .sorted(Comparator.comparing(entry -> entry.getFileName().toString()))
                    .toList();
        } catch (IOException e) {
            throw new InvalidSubtitleException("Failed to list sidecar files in media directory", e);
        }
    }

    private record LocatedVideo(Path folderRoot, Path videoFile) {
    }
}
