package com.ensub.media.service;

import com.ensub.media.api.dto.LibraryFolderResponse;
import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MatchStatus;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.ConflictException;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import com.ensub.media.repository.MediaSourceRepository;
import java.nio.file.Path;
import java.util.List;
import java.util.Objects;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LibraryFolderService {

    private final LibraryFolderRepository folderRepository;
    private final MediaSourceRepository mediaSourceRepository;
    private final MediaSourceItemRepository itemRepository;
    private final LibraryPathGuard pathGuard;
    private final MediaScanner mediaScanner;

    public LibraryFolderService(
            LibraryFolderRepository folderRepository,
            MediaSourceRepository mediaSourceRepository,
            MediaSourceItemRepository itemRepository,
            LibraryPathGuard pathGuard,
            MediaScanner mediaScanner) {
        this.folderRepository = folderRepository;
        this.mediaSourceRepository = mediaSourceRepository;
        this.itemRepository = itemRepository;
        this.pathGuard = pathGuard;
        this.mediaScanner = mediaScanner;
    }

    @Transactional(readOnly = true)
    public List<LibraryFolderResponse> listFolders() {
        return folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE).stream()
                .map(LibraryFolderResponse::from)
                .toList();
    }

    @Transactional
    public LibraryFolderResponse addFolder(String rawPath) {
        MediaSourceEntity localSource = mediaSourceRepository.findByCode(MediaSourceEntity.LOCAL_CODE)
                .orElseThrow(() -> new IllegalStateException("Local media source is not initialized"));
        Path realPath = pathGuard.requireReadableDirectory(rawPath);
        String canonicalPath = realPath.toString();

        if (folderRepository.existsByMediaSourceIdAndPath(localSource.getId(), canonicalPath)) {
            throw new ConflictException("Library folder is already registered: " + canonicalPath);
        }
        List<LibraryFolderEntity> existingFolders =
                folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE);
        for (LibraryFolderEntity existing : existingFolders) {
            if (pathGuard.overlaps(realPath, Path.of(existing.getPath()))) {
                throw new ConflictException(
                        "Library folder overlaps with already registered folder: " + existing.getPath());
            }
        }

        try {
            LibraryFolderEntity saved = folderRepository.save(new LibraryFolderEntity(localSource, canonicalPath));
            return LibraryFolderResponse.from(saved);
        } catch (DataIntegrityViolationException e) {
            throw new ConflictException("Library folder is already registered: " + canonicalPath);
        }
    }

    @Transactional
    public void deleteFolder(long folderId) {
        LibraryFolderEntity folder = folderRepository.findById(folderId)
                .orElseThrow(() -> new ResourceNotFoundException("Library folder not found: " + folderId));

        List<LibraryFolderEntity> otherFolders =
                folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE).stream()
                        .filter(other -> !Objects.equals(other.getId(), folderId))
                        .toList();
        List<MediaSourceItemEntity> orphaned = itemRepository.findByMediaSourceCode(MediaSourceEntity.LOCAL_CODE)
                .stream()
                .filter(item -> item.getMatchStatus() != MatchStatus.CONFIRMED)
                .filter(item -> pathGuard.isLexicallyInside(Path.of(folder.getPath()), item.getLocalPath()))
                .filter(item -> otherFolders.stream()
                        .noneMatch(other -> pathGuard.isLexicallyInside(Path.of(other.getPath()), item.getLocalPath())))
                .toList();
        if (!orphaned.isEmpty()) {
            itemRepository.deleteAll(orphaned);
        }
        folderRepository.delete(folder);
    }

    @Transactional
    public ScanResult scanFolder(long folderId) {
        return mediaScanner.scanFolder(folderId);
    }
}
