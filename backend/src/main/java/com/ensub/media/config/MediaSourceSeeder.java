package com.ensub.media.config;

import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.repository.MediaSourceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class MediaSourceSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MediaSourceSeeder.class);

    private final MediaSourceRepository mediaSourceRepository;

    public MediaSourceSeeder(MediaSourceRepository mediaSourceRepository) {
        this.mediaSourceRepository = mediaSourceRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (mediaSourceRepository.existsByCode(MediaSourceEntity.LOCAL_CODE)) {
            return;
        }
        try {
            mediaSourceRepository.save(new MediaSourceEntity(
                    MediaSourceEntity.LOCAL_CODE,
                    MediaSourceEntity.LOCAL_NAME,
                    MediaSourceEntity.TYPE_LOCAL));
            log.info("Seeded media source '{}'", MediaSourceEntity.LOCAL_CODE);
        } catch (DataIntegrityViolationException e) {
            if (!mediaSourceRepository.existsByCode(MediaSourceEntity.LOCAL_CODE)) {
                throw e;
            }
        }
    }
}
