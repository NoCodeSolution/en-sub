package com.ensub.subtitle.service;

import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.service.LibraryFileWalker;
import com.ensub.media.service.LibraryPathGuard;
import com.ensub.media.service.MediaItemSidecarIndexer;
import com.ensub.media.service.MediaSourceItemsDeletionListener;
import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.exception.InvalidSubtitleException;
import com.ensub.subtitle.exception.SubtitleNotFoundException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class SidecarSubtitleScanner implements MediaItemSidecarIndexer, MediaSourceItemsDeletionListener {

    private static final Logger log = LoggerFactory.getLogger(SidecarSubtitleScanner.class);

    private final SidecarTrackRegistry registry;
    private final LibraryPathGuard pathGuard;
    private final SidecarFileMatcher sidecarMatcher;
    private final SrtToVttConverter converter;

    public SidecarSubtitleScanner(
            SidecarTrackRegistry registry,
            LibraryPathGuard pathGuard,
            SidecarFileMatcher sidecarMatcher,
            SrtToVttConverter converter) {
        this.registry = registry;
        this.pathGuard = pathGuard;
        this.sidecarMatcher = sidecarMatcher;
        this.converter = converter;
    }

    public List<SubtitleTrackResponse> scanSidecar(long fileId, String defaultLanguage) {
        String normalizedDefault = defaultLanguage == null || defaultLanguage.isBlank()
                ? null
                : SubtitleLanguages.normalizeAndValidate(defaultLanguage);

        MediaSourceItemEntity item = registry.loadItem(fileId);
        Path folderRoot = Path.of(item.getLibraryFolder().getPath());
        Path videoFile = pathGuard.resolveFileInside(folderRoot, item.getLocalPath())
                .orElseThrow(() -> new SubtitleNotFoundException("Media file is missing or outside its library folder"));

        Path videoDir = videoFile.getParent();
        if (videoDir == null) {
            throw new SubtitleNotFoundException("Media file has no parent directory");
        }
        String videoName = videoFile.getFileName().toString();

        List<SidecarTrackRegistry.ConvertedSidecar> converted = new ArrayList<>();
        for (Path candidate : listSidecarCandidates(videoDir, videoName, normalizedDefault)) {
            String fileName = candidate.getFileName().toString();
            String language = sidecarMatcher.matchLanguage(videoName, fileName, normalizedDefault)
                    .orElseThrow();
            String relativePath = LibraryFileWalker.toLocalPath(folderRoot, candidate);
            Path safeFile = pathGuard.resolveFileInside(folderRoot, relativePath)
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
            converted.add(new SidecarTrackRegistry.ConvertedSidecar(
                    language, fileName, vttBytes, Checksums.sha256Hex(vttBytes)));
        }

        List<SubtitleTrackResponse> registered = registry.registerSidecars(fileId, converted);
        log.debug("Sidecar scan for media file {} registered {} tracks", fileId, registered.size());
        return registered;
    }

    @Override
    public void indexSidecars(long mediaSourceItemId) {
        try {
            scanSidecar(mediaSourceItemId, null);
        } catch (SubtitleNotFoundException e) {
            log.debug("Skipping sidecar indexing for missing media source item {}", mediaSourceItemId);
        }
    }

    @Override
    public Long indexSidecarsForUploadedSubtitle(long libraryFolderId, String subtitleLocalPath) {
        String subtitleName = fileNameOf(subtitleLocalPath);
        String parent = parentOf(subtitleLocalPath);
        Long matchedVideoId = null;
        for (MediaSourceItemEntity video : registry.findFolderItems(libraryFolderId)) {
            if (video.getLocalPath() == null
                    || !parent.equals(parentOf(video.getLocalPath()))
                    || sidecarMatcher.matchLanguage(fileNameOf(video.getLocalPath()), subtitleName, null).isEmpty()) {
                continue;
            }
            if (matchedVideoId == null) {
                matchedVideoId = video.getId();
            }
            indexSidecars(video.getId());
        }
        return matchedVideoId;
    }

    @Override
    public void beforeItemsDeleted(Collection<Long> mediaSourceItemIds) {
        registry.deleteByMediaSourceItemIds(mediaSourceItemIds);
    }

    private static String fileNameOf(String localPath) {
        int slash = localPath.lastIndexOf('/');
        return slash >= 0 ? localPath.substring(slash + 1) : localPath;
    }

    private static String parentOf(String localPath) {
        int slash = localPath.lastIndexOf('/');
        return slash >= 0 ? localPath.substring(0, slash) : "";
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
}
