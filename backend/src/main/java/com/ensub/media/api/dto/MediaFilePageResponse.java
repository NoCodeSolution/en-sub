package com.ensub.media.api.dto;

import java.util.List;

public record MediaFilePageResponse(
        List<MediaFileResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages) {
}
