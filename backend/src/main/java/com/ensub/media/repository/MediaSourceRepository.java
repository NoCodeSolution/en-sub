package com.ensub.media.repository;

import com.ensub.media.domain.MediaSourceEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaSourceRepository extends JpaRepository<MediaSourceEntity, Long> {

    Optional<MediaSourceEntity> findByCode(String code);

    boolean existsByCode(String code);
}
