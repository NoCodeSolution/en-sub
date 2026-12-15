package com.ensub.subtitle.domain;

import com.ensub.media.domain.EpisodeEntity;
import com.ensub.media.domain.MediaItemEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "subtitle_tracks")
public class SubtitleTrackEntity {

    public static final String FORMAT_VTT = "VTT";
    public static final String SOURCE_USER_UPLOAD = "USER_UPLOAD";
    public static final String SOURCE_PROVIDER = "PROVIDER";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_item_id")
    private MediaItemEntity mediaItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "episode_id")
    private EpisodeEntity episode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_source_item_id")
    private MediaSourceItemEntity mediaSourceItem;

    @Column(name = "language_code", nullable = false, length = 10)
    private String languageCode;

    @Column(name = "label", length = 150)
    private String label;

    @Column(name = "format", nullable = false, length = 10)
    private String format;

    @Column(name = "storage_key", nullable = false, columnDefinition = "TEXT")
    private String storageKey;

    @Column(name = "original_filename", length = 500)
    private String originalFilename;

    @Column(name = "source_type", nullable = false, length = 30)
    private String sourceType;

    @Column(name = "provider", length = 50)
    private String provider;

    @Column(name = "checksum", length = 128)
    private String checksum;

    @Column(name = "is_default", nullable = false)
    private boolean isDefault = false;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected SubtitleTrackEntity() {
    }

    public static SubtitleTrackEntity userUpload(
            MediaItemEntity mediaItem,
            EpisodeEntity episode,
            String languageCode,
            String label,
            String storageKey,
            String originalFilename,
            String checksum) {
        SubtitleTrackEntity track = sidecarUpload(null, languageCode, label, storageKey, originalFilename, checksum);
        if ((mediaItem == null) == (episode == null)) {
            throw new IllegalArgumentException("Exactly one of mediaItem or episode must be set");
        }
        track.mediaItem = mediaItem;
        track.episode = episode;
        return track;
    }

    public static SubtitleTrackEntity sidecarUpload(
            MediaSourceItemEntity mediaSourceItem,
            String languageCode,
            String label,
            String storageKey,
            String originalFilename,
            String checksum) {
        SubtitleTrackEntity track = new SubtitleTrackEntity();
        track.mediaSourceItem = mediaSourceItem;
        track.languageCode = languageCode;
        track.label = label;
        track.format = FORMAT_VTT;
        track.storageKey = storageKey;
        track.originalFilename = originalFilename;
        track.sourceType = SOURCE_USER_UPLOAD;
        track.checksum = checksum;
        return track;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public MediaItemEntity getMediaItem() {
        return mediaItem;
    }

    public EpisodeEntity getEpisode() {
        return episode;
    }

    public MediaSourceItemEntity getMediaSourceItem() {
        return mediaSourceItem;
    }

    public String getLanguageCode() {
        return languageCode;
    }

    public String getLabel() {
        return label;
    }

    public String getFormat() {
        return format;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public String getOriginalFilename() {
        return originalFilename;
    }

    public String getSourceType() {
        return sourceType;
    }

    public String getProvider() {
        return provider;
    }

    public String getChecksum() {
        return checksum;
    }

    public boolean isDefault() {
        return isDefault;
    }

    public Long getCreatedBy() {
        return createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
