package com.ensub.media.repository;

import com.ensub.media.domain.MediaSourceItemEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaSourceItemRepository extends JpaRepository<MediaSourceItemEntity, Long> {

    List<MediaSourceItemEntity> findByLibraryFolderId(long libraryFolderId);

    Optional<MediaSourceItemEntity> findByLibraryFolderIdAndLocalPath(long libraryFolderId, String localPath);

    @EntityGraph(attributePaths = {"mediaItem", "episode"})
    Page<MediaSourceItemEntity> findByMediaSourceCodeOrderByIdAsc(String mediaSourceCode, Pageable pageable);

    Optional<MediaSourceItemEntity> findByIdAndMediaSourceCode(long id, String mediaSourceCode);

    @EntityGraph(attributePaths = {"libraryFolder", "libraryFolder.mediaSource", "mediaItem", "episode"})
    Optional<MediaSourceItemEntity> findDetailedByIdAndMediaSourceCode(long id, String mediaSourceCode);
}
