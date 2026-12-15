package com.ensub.media.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "media_source_items")
public class MediaSourceItemEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "media_source_id", nullable = false)
    private MediaSourceEntity mediaSource;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "library_folder_id", nullable = false)
    private LibraryFolderEntity libraryFolder;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_item_id")
    private MediaItemEntity mediaItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "episode_id")
    private EpisodeEntity episode;

    @Column(name = "external_id", length = 255)
    private String externalId;

    @Column(name = "external_url", columnDefinition = "TEXT")
    private String externalUrl;

    @Column(name = "local_path", columnDefinition = "TEXT")
    private String localPath;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "file_modified_at")
    private Instant fileModifiedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "match_status", nullable = false, length = 20)
    private MatchStatus matchStatus = MatchStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected MediaSourceItemEntity() {
    }

    public static MediaSourceItemEntity pendingLocalFile(
            LibraryFolderEntity libraryFolder,
            String localPath,
            long fileSize,
            Instant fileModifiedAt) {
        MediaSourceItemEntity item = new MediaSourceItemEntity();
        item.mediaSource = libraryFolder.getMediaSource();
        item.libraryFolder = libraryFolder;
        item.localPath = localPath;
        item.fileSize = fileSize;
        item.fileModifiedAt = truncateToMicros(fileModifiedAt);
        item.matchStatus = MatchStatus.PENDING;
        return item;
    }

    public static Instant truncateToMicros(Instant instant) {
        return instant == null ? null : instant.truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
        if (matchStatus == null) {
            matchStatus = MatchStatus.PENDING;
        }
    }

    public boolean hasSameFileMetadata(long size, Instant modifiedAt) {
        return Objects.equals(fileSize, size)
                && Objects.equals(truncateToMicros(fileModifiedAt), truncateToMicros(modifiedAt));
    }

    public boolean applyFileChange(long size, Instant modifiedAt) {
        if (hasSameFileMetadata(size, modifiedAt)) {
            return false;
        }
        this.fileSize = size;
        this.fileModifiedAt = truncateToMicros(modifiedAt);
        if (this.matchStatus != MatchStatus.PENDING) {
            this.matchStatus = MatchStatus.PENDING;
            this.mediaItem = null;
            this.episode = null;
        }
        return true;
    }

    public void confirmMatch(MediaItemEntity mediaItem, EpisodeEntity episode) {
        if ((mediaItem == null) == (episode == null)) {
            throw new IllegalArgumentException("Exactly one of mediaItem or episode must be set");
        }
        this.mediaItem = mediaItem;
        this.episode = episode;
        this.matchStatus = MatchStatus.CONFIRMED;
    }

    public Long getId() {
        return id;
    }

    public MediaSourceEntity getMediaSource() {
        return mediaSource;
    }

    public LibraryFolderEntity getLibraryFolder() {
        return libraryFolder;
    }

    public MediaItemEntity getMediaItem() {
        return mediaItem;
    }

    public EpisodeEntity getEpisode() {
        return episode;
    }

    public String getExternalId() {
        return externalId;
    }

    public String getExternalUrl() {
        return externalUrl;
    }

    public String getLocalPath() {
        return localPath;
    }

    public Long getFileSize() {
        return fileSize;
    }

    public Instant getFileModifiedAt() {
        return fileModifiedAt;
    }

    public MatchStatus getMatchStatus() {
        return matchStatus;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
