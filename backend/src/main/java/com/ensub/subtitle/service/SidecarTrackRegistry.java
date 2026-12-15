package com.ensub.subtitle.service;

import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.domain.SubtitleTrackEntity;
import com.ensub.subtitle.exception.SubtitleNotFoundException;
import com.ensub.subtitle.repository.SubtitleTrackRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class SidecarTrackRegistry {

    private static final Logger log = LoggerFactory.getLogger(SidecarTrackRegistry.class);

    private final MediaSourceItemRepository itemRepository;
    private final SubtitleTrackRepository trackRepository;
    private final SubtitleStorage storage;

    public SidecarTrackRegistry(
            MediaSourceItemRepository itemRepository,
            SubtitleTrackRepository trackRepository,
            SubtitleStorage storage) {
        this.itemRepository = itemRepository;
        this.trackRepository = trackRepository;
        this.storage = storage;
    }

    @Transactional(readOnly = true)
    public MediaSourceItemEntity loadItem(long fileId) {
        return itemRepository.findDetailedByIdAndMediaSourceCode(fileId, MediaSourceEntity.LOCAL_CODE)
                .orElseThrow(() -> new SubtitleNotFoundException("Media file not found: " + fileId));
    }

    @Transactional(readOnly = true)
    public List<MediaSourceItemEntity> findFolderItems(long folderId) {
        return itemRepository.findByLibraryFolderId(folderId);
    }

    @Transactional(readOnly = true)
    public List<SubtitleTrackResponse> listByMediaSourceItemId(long fileId) {
        loadItem(fileId);
        return trackRepository.findByMediaSourceItemIdOrderByIdAsc(fileId).stream()
                .map(SubtitleTrackResponse::from)
                .toList();
    }

    @Transactional
    public List<SubtitleTrackResponse> registerSidecars(long fileId, List<ConvertedSidecar> sidecars) {
        MediaSourceItemEntity item = loadItem(fileId);
        List<SubtitleTrackResponse> registered = new ArrayList<>();
        for (ConvertedSidecar sidecar : sidecars) {
            var existing = trackRepository.findFirstByMediaSourceItemIdAndLanguageCodeAndChecksum(
                    fileId, sidecar.languageCode(), sidecar.checksum());
            if (existing.isPresent()) {
                registered.add(SubtitleTrackResponse.from(existing.get()));
                continue;
            }
            String storageKey = storage.save(sidecar.vttBytes());
            try {
                String label = sidecar.fileName().length() <= SubtitleUploadValidator.MAX_LABEL_LENGTH
                        ? sidecar.fileName()
                        : sidecar.fileName().substring(0, SubtitleUploadValidator.MAX_LABEL_LENGTH);
                SubtitleTrackEntity saved = trackRepository.saveAndFlush(SubtitleTrackEntity.sidecarUpload(
                        item, sidecar.languageCode(), label, storageKey, sidecar.fileName(), sidecar.checksum()));
                registered.add(SubtitleTrackResponse.from(saved));
            } catch (RuntimeException e) {
                storage.delete(storageKey);
                throw e;
            }
        }
        return registered;
    }

    @Transactional
    public void deleteByMediaSourceItemIds(Collection<Long> mediaSourceItemIds) {
        List<SubtitleTrackEntity> tracks = trackRepository.findByMediaSourceItemIdIn(mediaSourceItemIds);
        if (tracks.isEmpty()) {
            return;
        }
        List<String> storageKeys = tracks.stream()
                .filter(track -> track.getMediaItem() == null && track.getEpisode() == null)
                .map(SubtitleTrackEntity::getStorageKey)
                .toList();
        trackRepository.deleteAll(tracks);
        deleteStorageAfterCommit(storageKeys);
    }

    private void deleteStorageAfterCommit(List<String> storageKeys) {
        if (storageKeys.isEmpty()) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    storageKeys.forEach(SidecarTrackRegistry.this::deleteStorageQuietly);
                }
            });
        } else {
            storageKeys.forEach(this::deleteStorageQuietly);
        }
    }

    private void deleteStorageQuietly(String storageKey) {
        try {
            storage.delete(storageKey);
        } catch (RuntimeException e) {
            log.warn("Failed to delete sidecar storage file {}", storageKey, e);
        }
    }

    public record ConvertedSidecar(String languageCode, String fileName, byte[] vttBytes, String checksum) {
    }
}
