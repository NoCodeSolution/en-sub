package com.ensub.subtitle.api.dto;

import com.ensub.subtitle.domain.SubtitleTrackEntity;
import java.time.Instant;

public record SubtitleTrackResponse(
        Long id,
        Long mediaItemId,
        Long episodeId,
        Long mediaSourceItemId,
        String languageCode,
        String label,
        String format,
        String originalFilename,
        String sourceType,
        String provider,
        String checksum,
        boolean isDefault,
        Instant createdAt) {

    public static SubtitleTrackResponse from(SubtitleTrackEntity track) {
        return new SubtitleTrackResponse(
                track.getId(),
                track.getMediaItem() != null ? track.getMediaItem().getId() : null,
                track.getEpisode() != null ? track.getEpisode().getId() : null,
                track.getMediaSourceItem() != null ? track.getMediaSourceItem().getId() : null,
                track.getLanguageCode(),
                track.getLabel(),
                track.getFormat(),
                track.getOriginalFilename(),
                track.getSourceType(),
                track.getProvider(),
                track.getChecksum(),
                track.isDefault(),
                track.getCreatedAt());
    }
}
