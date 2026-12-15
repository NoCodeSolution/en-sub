package com.ensub.media.service;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MatchStatus;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MediaScanReconciler {

    private final LibraryFolderRepository folderRepository;
    private final MediaSourceItemRepository itemRepository;
    private final List<MediaSourceItemsDeletionListener> deletionListeners;

    public MediaScanReconciler(
            LibraryFolderRepository folderRepository,
            MediaSourceItemRepository itemRepository,
            List<MediaSourceItemsDeletionListener> deletionListeners) {
        this.folderRepository = folderRepository;
        this.itemRepository = itemRepository;
        this.deletionListeners = deletionListeners;
    }

    @Transactional(readOnly = true)
    public LibraryFolderEntity loadFolder(long folderId) {
        return folderRepository.findWithSourceById(folderId)
                .orElseThrow(() -> new ResourceNotFoundException("Library folder not found: " + folderId));
    }

    @Transactional
    public ReconcileResult reconcile(long folderId, List<ScannedVideoFile> scanned) {
        LibraryFolderEntity folder = folderRepository.findById(folderId)
                .orElseThrow(() -> new ResourceNotFoundException("Library folder not found: " + folderId));

        Map<String, MediaSourceItemEntity> candidates = new HashMap<>();
        for (MediaSourceItemEntity item : itemRepository.findByLibraryFolderId(folderId)) {
            if (item.getLocalPath() != null) {
                candidates.put(item.getLocalPath(), item);
            }
        }

        List<MediaSourceItemEntity> toAdd = new ArrayList<>();
        List<MediaSourceItemEntity> present = new ArrayList<>();
        List<MediaSourceItemEntity> toDelete = new ArrayList<>();
        int added = 0;
        int updated = 0;

        for (ScannedVideoFile file : scanned) {
            MediaSourceItemEntity existing = candidates.remove(file.localPath());
            if (existing != null) {
                if (existing.applyFileChange(file.size(), file.modifiedAt())) {
                    updated++;
                }
                present.add(existing);
            } else {
                MediaSourceItemEntity created = MediaSourceItemEntity.pendingLocalFile(
                        folder, file.localPath(), file.size(), file.modifiedAt());
                toAdd.add(created);
                present.add(created);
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
            deleteItems(toDelete);
        }
        folder.markScanned(Instant.now());

        return new ReconcileResult(
                new ScanResult(scanned.size(), added, updated, missing),
                present.stream().map(MediaSourceItemEntity::getId).filter(Objects::nonNull).toList());
    }

    @Transactional
    public MediaSourceItemEntity registerUploadedFile(
            long folderId, String localPath, long size, Instant modifiedAt) {
        LibraryFolderEntity folder = folderRepository.findById(folderId)
                .orElseThrow(() -> new ResourceNotFoundException("Library folder not found: " + folderId));
        return itemRepository.findByLibraryFolderIdAndLocalPath(folderId, localPath)
                .map(existing -> {
                    existing.applyFileChange(size, modifiedAt);
                    return existing;
                })
                .orElseGet(() -> itemRepository.saveAndFlush(
                        MediaSourceItemEntity.pendingLocalFile(folder, localPath, size, modifiedAt)));
    }

    public void deleteItems(List<MediaSourceItemEntity> items) {
        List<Long> ids = items.stream().map(MediaSourceItemEntity::getId).filter(Objects::nonNull).toList();
        if (!ids.isEmpty()) {
            deletionListeners.forEach(listener -> listener.beforeItemsDeleted(ids));
        }
        itemRepository.deleteAll(items);
    }

    public record ReconcileResult(ScanResult scanResult, List<Long> presentItemIds) {
    }
}
