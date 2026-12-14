package com.ensub.media.repository;

import com.ensub.media.domain.LibraryFolderEntity;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LibraryFolderRepository extends JpaRepository<LibraryFolderEntity, Long> {

    @EntityGraph(attributePaths = "mediaSource")
    List<LibraryFolderEntity> findByMediaSourceCodeOrderByIdAsc(String mediaSourceCode);

    boolean existsByMediaSourceIdAndPath(long mediaSourceId, String path);
}
