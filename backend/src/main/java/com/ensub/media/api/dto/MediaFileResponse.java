package com.ensub.media.api.dto;

import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.domain.MatchStatus;
import java.time.Instant;

public record MediaFileResponse(
        Long id,
        String localPath,
        Long size,
        Instant modifiedAt,
        MatchStatus matchStatus,
        Long mediaItemId,
        Long episodeId) {

    public static MediaFileResponse from(MediaSourceItemEntity item) {
        return new MediaFileResponse(
                item.getId(),
                item.getLocalPath(),
                item.getFileSize(),
                item.getFileModifiedAt(),
                item.getMatchStatus(),
                item.getMediaItem() != null ? item.getMediaItem().getId() : null,
                item.getEpisode() != null ? item.getEpisode().getId() : null);
    }
}
