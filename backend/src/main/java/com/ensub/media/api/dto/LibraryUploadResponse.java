package com.ensub.media.api.dto;

public record LibraryUploadResponse(
        Long fileId,
        String localPath,
        long size,
        String fileType,
        Long videoFileId) {
}
