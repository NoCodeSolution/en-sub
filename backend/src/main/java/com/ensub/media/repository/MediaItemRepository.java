package com.ensub.media.repository;

import com.ensub.media.domain.MediaItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaItemRepository extends JpaRepository<MediaItemEntity, Long> {
}
