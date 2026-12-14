package com.ensub.media.service;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MatchStatus;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.InvalidRequestException;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MediaScanner {

    private static final Logger log = LoggerFactory.getLogger(MediaScanner.class);

    private final LibraryFileWalker fileWalker;
    private final LibraryPathGuard pathGuard;
    private final LibraryFolderRepository folderRepository;
    private final MediaSourceItemRepository itemRepository;

    public MediaScanner(
            LibraryFileWalker fileWalker,
            LibraryPathGuard pathGuard,
            LibraryFolderRepository folderRepository,
            MediaSourceItemRepository itemRepository) {
        this.fileWalker = fileWalker;
        this.pathGuard = pathGuard;
        this.folderRepository = folderRepository;
        this.itemRepository = itemRepository;
    }

    @Transactional
    public ScanResult scanFolder(long folderId) {
        LibraryFolderEntity folder = folderRepository.findById(folderId)
                .orElseThrow(() -> new ResourceNotFoundException("Library folder not found: " + folderId));
        return scanFolder(folder);
    }

    @Transactional
    public ScanResult scanFolder(LibraryFolderEntity folder) {
        final List<ScannedVideoFile> scanned;
        try {
            scanned = fileWalker.scan(Path.of(folder.getPath()));
        } catch (IOException e) {
            throw new InvalidRequestException("Failed to scan library folder: " + e.getMessage(), e);
        }
        return reconcile(folder, scanned);
    }

    ScanResult reconcile(LibraryFolderEntity folder, List<ScannedVideoFile> scanned) {
        MediaSourceEntity source = folder.getMediaSource();
        List<LibraryFolderEntity> allFolders = folderRepository.findByMediaSourceCodeOrderByIdAsc(source.getCode());
        List<MediaSourceItemEntity> existingItems = itemRepository.findByMediaSourceCode(source.getCode());

        Set<String> presentInOtherFolders = new HashSet<>();
        Map<String, MediaSourceItemEntity> candidates = new HashMap<>();
        for (MediaSourceItemEntity item : existingItems) {
            String localPath = item.getLocalPath();
            if (localPath == null || localPath.isBlank()) {
                continue;
            }
            boolean inOtherFolder = allFolders.stream()
                    .filter(other -> !Objects.equals(other.getId(), folder.getId()))
                    .anyMatch(other -> pathGuard.resolveFileInside(Path.of(other.getPath()), localPath).isPresent());
            if (inOtherFolder) {
                presentInOtherFolders.add(localPath);
            } else {
                candidates.put(localPath, item);
            }
        }

        List<MediaSourceItemEntity> toAdd = new ArrayList<>();
        List<MediaSourceItemEntity> toDelete = new ArrayList<>();
        int added = 0;
        int updated = 0;

        for (ScannedVideoFile file : scanned) {
            MediaSourceItemEntity existing = candidates.remove(file.localPath());
            if (existing != null) {
                if (existing.applyFileChange(file.size(), file.modifiedAt())) {
                    updated++;
                }
            } else if (presentInOtherFolders.contains(file.localPath())) {
                log.debug(
                        "Skipping '{}' in folder {}: relative path is already indexed from another library folder",
                        file.localPath(),
                        folder.getId());
            } else {
                toAdd.add(MediaSourceItemEntity.pendingLocalFile(
                        source, file.localPath(), file.size(), file.modifiedAt()));
                added++;
            }
        }

        int missing = candidates.size();
        for (MediaSourceItemEntity missingItem : candidates.values()) {
            if (missingItem.getMatchStatus() != MatchStatus.CONFIRMED) {
                toDelete.add(missingItem);
            }
        }

        if (!toAdd.isEmpty()) {
            itemRepository.saveAll(toAdd);
        }
        if (!toDelete.isEmpty()) {
            itemRepository.deleteAll(toDelete);
        }
        folder.markScanned(Instant.now());
        folderRepository.save(folder);

        return new ScanResult(scanned.size(), added, updated, missing);
    }
}
