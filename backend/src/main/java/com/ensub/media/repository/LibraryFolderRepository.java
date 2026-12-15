package com.ensub.media.repository;

import com.ensub.media.domain.LibraryFolderEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LibraryFolderRepository extends JpaRepository<LibraryFolderEntity, Long> {

    @EntityGraph(attributePaths = "mediaSource")
    List<LibraryFolderEntity> findByMediaSourceCodeOrderByIdAsc(String mediaSourceCode);

    @EntityGraph(attributePaths = "mediaSource")
    Optional<LibraryFolderEntity> findWithSourceById(long id);

    boolean existsByMediaSourceIdAndPath(long mediaSourceId, String path);
}
