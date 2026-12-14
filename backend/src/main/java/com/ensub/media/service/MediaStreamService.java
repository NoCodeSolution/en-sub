package com.ensub.media.service;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.ResourceRegion;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MediaStreamService {

    private final MediaSourceItemRepository itemRepository;
    private final LibraryFolderRepository folderRepository;
    private final LibraryPathGuard pathGuard;

    public MediaStreamService(
            MediaSourceItemRepository itemRepository,
            LibraryFolderRepository folderRepository,
            LibraryPathGuard pathGuard) {
        this.itemRepository = itemRepository;
        this.folderRepository = folderRepository;
        this.pathGuard = pathGuard;
    }

    @Transactional(readOnly = true)
    public ResponseEntity<Resource> buildFullResponse(long fileId) {
        ResolvedFile file = resolveFile(fileId);
        return ResponseEntity.ok()
                .contentType(file.contentType())
                .contentLength(file.contentLength())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .body(file.resource());
    }

    @Transactional(readOnly = true)
    public ResponseEntity<ResourceRegion> buildRangeResponse(long fileId, String rangeHeader) {
        ResolvedFile file = resolveFile(fileId);
        final List<ResourceRegion> regions;
        try {
            regions = HttpRange.toResourceRegions(HttpRange.parseRanges(rangeHeader), file.resource());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .header(HttpHeaders.CONTENT_RANGE, "bytes */" + file.contentLength())
                    .build();
        }

        ResourceRegion region = coalesce(regions, file.resource());
        return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                .contentType(file.contentType())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .body(region);
    }

    private ResolvedFile resolveFile(long fileId) {
        MediaSourceItemEntity item = itemRepository.findByIdAndMediaSourceCode(fileId, MediaSourceEntity.LOCAL_CODE)
                .orElseThrow(() -> new ResourceNotFoundException("Media file not found: " + fileId));

        Path realFile = folderRepository.findByMediaSourceCodeOrderByIdAsc(MediaSourceEntity.LOCAL_CODE).stream()
                .filter(LibraryFolderEntity::isEnabled)
                .map(folder -> pathGuard.resolveFileInside(Path.of(folder.getPath()), item.getLocalPath()))
                .flatMap(Optional::stream)
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Media file is missing or outside library folders"));

        Resource resource = new FileSystemResource(realFile);
        final long contentLength;
        try {
            contentLength = resource.contentLength();
        } catch (IOException e) {
            throw new ResourceNotFoundException("Media file cannot be read: " + fileId);
        }
        MediaType contentType = MediaTypeFactory.getMediaType(resource).orElse(MediaType.APPLICATION_OCTET_STREAM);
        return new ResolvedFile(resource, contentLength, contentType);
    }

    private ResourceRegion coalesce(List<ResourceRegion> regions, Resource resource) {
        if (regions.size() == 1) {
            return regions.get(0);
        }
        long position = regions.get(0).getPosition();
        ResourceRegion last = regions.get(regions.size() - 1);
        long count = last.getPosition() + last.getCount() - position;
        return new ResourceRegion(resource, position, count);
    }

    private record ResolvedFile(Resource resource, long contentLength, MediaType contentType) {
    }
}
