package com.ensub.media.service;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.exception.InvalidRequestException;
import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class MediaScanner {

    private static final Logger log = LoggerFactory.getLogger(MediaScanner.class);

    private final LibraryFileWalker fileWalker;
    private final MediaScanReconciler reconciler;
    private final ObjectProvider<MediaItemSidecarIndexer> sidecarIndexer;

    public MediaScanner(
            LibraryFileWalker fileWalker,
            MediaScanReconciler reconciler,
            ObjectProvider<MediaItemSidecarIndexer> sidecarIndexer) {
        this.fileWalker = fileWalker;
        this.reconciler = reconciler;
        this.sidecarIndexer = sidecarIndexer;
    }

    public ScanResult scanFolder(long folderId) {
        LibraryFolderEntity folder = reconciler.loadFolder(folderId);
        return scanFolder(folder);
    }

    public ScanResult scanFolder(LibraryFolderEntity folder) {
        final List<ScannedVideoFile> scanned;
        try {
            scanned = fileWalker.scan(Path.of(folder.getPath()));
        } catch (IOException e) {
            throw new InvalidRequestException("Failed to scan library folder: " + e.getMessage(), e);
        }
        MediaScanReconciler.ReconcileResult result = reconciler.reconcile(folder.getId(), scanned);
        indexSidecars(result.presentItemIds());
        return result.scanResult();
    }

    public void indexSidecars(List<Long> itemIds) {
        forEachSidecarIndexer(indexer -> {
            for (Long itemId : itemIds) {
                try {
                    indexer.indexSidecars(itemId);
                } catch (Exception e) {
                    log.warn("Failed to index sidecar subtitles for media source item {}", itemId, e);
                }
            }
        });
    }

    public void forEachSidecarIndexer(java.util.function.Consumer<MediaItemSidecarIndexer> action) {
        sidecarIndexer.ifAvailable(indexer -> {
            try {
                action.accept(indexer);
            } catch (Exception e) {
                log.warn("Sidecar indexing callback failed", e);
            }
        });
    }
}
