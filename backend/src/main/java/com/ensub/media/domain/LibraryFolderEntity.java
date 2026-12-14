package com.ensub.media.domain;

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
@Table(name = "library_folders")
public class LibraryFolderEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "media_source_id", nullable = false)
    private MediaSourceEntity mediaSource;

    @Column(name = "path", nullable = false, columnDefinition = "TEXT")
    private String path;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    @Column(name = "last_scanned_at")
    private Instant lastScannedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected LibraryFolderEntity() {
    }

    public LibraryFolderEntity(MediaSourceEntity mediaSource, String path) {
        this.mediaSource = mediaSource;
        this.path = path;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public void markScanned(Instant scannedAt) {
        this.lastScannedAt = scannedAt;
    }

    public Long getId() {
        return id;
    }

    public MediaSourceEntity getMediaSource() {
        return mediaSource;
    }

    public String getPath() {
        return path;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public Instant getLastScannedAt() {
        return lastScannedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
