package com.ensub.subtitle.repository;

import com.ensub.subtitle.domain.SubtitleTrackEntity;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubtitleTrackRepository extends JpaRepository<SubtitleTrackEntity, Long> {

    List<SubtitleTrackEntity> findByMediaItemIdOrderByIdAsc(long mediaItemId);

    List<SubtitleTrackEntity> findByEpisodeIdOrderByIdAsc(long episodeId);

    List<SubtitleTrackEntity> findByMediaSourceItemIdOrderByIdAsc(long mediaSourceItemId);

    List<SubtitleTrackEntity> findByMediaSourceItemIdIn(Collection<Long> mediaSourceItemIds);

    Optional<SubtitleTrackEntity> findFirstByMediaItemIdAndLanguageCodeAndChecksum(
            long mediaItemId, String languageCode, String checksum);

    Optional<SubtitleTrackEntity> findFirstByEpisodeIdAndLanguageCodeAndChecksum(
            long episodeId, String languageCode, String checksum);

    Optional<SubtitleTrackEntity> findFirstByMediaSourceItemIdAndLanguageCodeAndChecksum(
            long mediaSourceItemId, String languageCode, String checksum);
}
