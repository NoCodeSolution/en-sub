package com.ensub.subtitle.repository;

import com.ensub.subtitle.domain.SubtitleTrackEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubtitleTrackRepository extends JpaRepository<SubtitleTrackEntity, Long> {

    List<SubtitleTrackEntity> findByMediaItemIdOrderByIdAsc(long mediaItemId);

    List<SubtitleTrackEntity> findByEpisodeIdOrderByIdAsc(long episodeId);

    Optional<SubtitleTrackEntity> findFirstByMediaItemIdAndLanguageCodeAndChecksum(
            long mediaItemId, String languageCode, String checksum);

    Optional<SubtitleTrackEntity> findFirstByEpisodeIdAndLanguageCodeAndChecksum(
            long episodeId, String languageCode, String checksum);
}
