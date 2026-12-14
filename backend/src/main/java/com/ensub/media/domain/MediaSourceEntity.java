package com.ensub.media.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "media_sources")
public class MediaSourceEntity {

    public static final String LOCAL_CODE = "local";
    public static final String LOCAL_NAME = "Local Library";
    public static final String TYPE_LOCAL = "LOCAL";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, length = 50, unique = true)
    private String code;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "source_type", nullable = false, length = 30)
    private String sourceType;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    protected MediaSourceEntity() {
    }

    public MediaSourceEntity(String code, String name, String sourceType) {
        this.code = code;
        this.name = name;
        this.sourceType = sourceType;
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getSourceType() {
        return sourceType;
    }

    public boolean isEnabled() {
        return enabled;
    }
}
