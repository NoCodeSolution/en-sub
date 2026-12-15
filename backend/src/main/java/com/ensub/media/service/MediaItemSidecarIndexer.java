package com.ensub.media.service;

public interface MediaItemSidecarIndexer {

    void indexSidecars(long mediaSourceItemId);

    default Long indexSidecarsForUploadedSubtitle(long libraryFolderId, String subtitleLocalPath) {
        return null;
    }
}
