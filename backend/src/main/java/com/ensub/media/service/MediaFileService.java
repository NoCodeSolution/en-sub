package com.ensub.media.service;

import com.ensub.media.api.dto.MediaFilePageResponse;
import com.ensub.media.api.dto.MediaFileResponse;
import com.ensub.media.domain.MediaSourceEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.InvalidRequestException;
import com.ensub.media.repository.MediaSourceItemRepository;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MediaFileService {

    public static final int MAX_PAGE_SIZE = 100;

    private final MediaSourceItemRepository itemRepository;

    public MediaFileService(MediaSourceItemRepository itemRepository) {
        this.itemRepository = itemRepository;
    }

    @Transactional(readOnly = true)
    public MediaFilePageResponse listFiles(int page, int size) {
        if (page < 0) {
            throw new InvalidRequestException("page must be >= 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidRequestException("size must be between 1 and " + MAX_PAGE_SIZE);
        }
        Page<MediaSourceItemEntity> result = itemRepository.findByMediaSourceCodeOrderByIdAsc(
                MediaSourceEntity.LOCAL_CODE, PageRequest.of(page, size));
        List<MediaFileResponse> content = result.getContent().stream()
                .map(MediaFileResponse::from)
                .toList();
        return new MediaFilePageResponse(
                content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }
}
