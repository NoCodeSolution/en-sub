package com.ensub.media.service;

import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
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

@Service
public class MediaStreamService {

    private final MediaSourceItemRepository itemRepository;
    private final LibraryPathGuard pathGuard;

    public MediaStreamService(MediaSourceItemRepository itemRepository, LibraryPathGuard pathGuard) {
        this.itemRepository = itemRepository;
        this.pathGuard = pathGuard;
    }

    public ResponseEntity<Resource> buildFullResponse(long fileId) {
        ResolvedFile file = resolveFile(fileId);
        return ResponseEntity.ok()
                .contentType(file.contentType())
                .contentLength(file.contentLength())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .body(file.resource());
    }

    public ResponseEntity<ResourceRegion> buildRangeResponse(long fileId, String rangeHeader) {
        ResolvedFile file = resolveFile(fileId);
        Optional<ResourceRegion> region = resolveSingleRegion(rangeHeader, file.contentLength(), file.resource());
        if (region.isEmpty()) {
            return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .header(HttpHeaders.CONTENT_RANGE, "bytes */" + file.contentLength())
                    .build();
        }
        return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                .contentType(file.contentType())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .body(region.get());
    }

    private Optional<ResourceRegion> resolveSingleRegion(String rangeHeader, long contentLength, Resource resource) {
        final List<HttpRange> ranges;
        try {
            ranges = HttpRange.parseRanges(rangeHeader);
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
        if (ranges.isEmpty() || contentLength <= 0) {
            return Optional.empty();
        }

        List<long[]> spans = new ArrayList<>();
        for (HttpRange range : ranges) {
            long start = range.getRangeStart(contentLength);
            long end = Math.min(range.getRangeEnd(contentLength), contentLength - 1);
            if (start >= 0 && start < contentLength && end >= start) {
                spans.add(new long[] {start, end});
            }
        }
        if (spans.isEmpty()) {
            return Optional.empty();
        }

        spans.sort(Comparator.comparingLong(span -> span[0]));
        long start = spans.get(0)[0];
        long end = spans.get(0)[1];
        for (int i = 1; i < spans.size(); i++) {
            long[] next = spans.get(i);
            if (next[0] > end + 1) {
                return Optional.empty();
            }
            end = Math.max(end, next[1]);
        }
        return Optional.of(new ResourceRegion(resource, start, end - start + 1));
    }

    private ResolvedFile resolveFile(long fileId) {
        MediaSourceItemEntity item =
                itemRepository.findDetailedByIdAndMediaSourceCode(fileId, MediaSourceEntity.LOCAL_CODE)
                        .orElseThrow(() -> new ResourceNotFoundException("Media file not found: " + fileId));

        LibraryFolderEntity folder = item.getLibraryFolder();
        if (!folder.isEnabled()) {
            throw new ResourceNotFoundException("Library folder is disabled");
        }
        Path realFile = pathGuard.resolveFileInside(Path.of(folder.getPath()), item.getLocalPath())
                .orElseThrow(() -> new ResourceNotFoundException("Media file is missing or outside its library folder"));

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

    private record ResolvedFile(Resource resource, long contentLength, MediaType contentType) {
    }
}
