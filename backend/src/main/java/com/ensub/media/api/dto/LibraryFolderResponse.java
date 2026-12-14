package com.ensub.media.api.dto;

import com.ensub.media.domain.LibraryFolderEntity;
import java.time.Instant;

public record LibraryFolderResponse(
        Long id,
        String path,
        boolean enabled,
        Instant lastScannedAt,
        Instant createdAt) {

    public static LibraryFolderResponse from(LibraryFolderEntity folder) {
        return new LibraryFolderResponse(
                folder.getId(),
                folder.getPath(),
                folder.isEnabled(),
                folder.getLastScannedAt(),
                folder.getCreatedAt());
    }
}
