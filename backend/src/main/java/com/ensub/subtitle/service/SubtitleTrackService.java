package com.ensub.subtitle.service;

import com.ensub.media.domain.EpisodeEntity;
import com.ensub.media.domain.MediaItemEntity;
import com.ensub.media.repository.EpisodeRepository;
import com.ensub.media.repository.MediaItemRepository;
import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.domain.SubtitleTrackEntity;
import com.ensub.subtitle.exception.InvalidSubtitleException;
import com.ensub.subtitle.exception.SubtitleNotFoundException;
import com.ensub.subtitle.repository.SubtitleTrackRepository;
import java.io.IOException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class SubtitleTrackService {

    private static final Logger log = LoggerFactory.getLogger(SubtitleTrackService.class);

    private final SubtitleTrackRepository trackRepository;
    private final MediaItemRepository mediaItemRepository;
    private final EpisodeRepository episodeRepository;
    private final SubtitleUploadValidator uploadValidator;
    private final SrtToVttConverter converter;
    private final SubtitleStorage storage;
    private final SidecarTrackRegistry sidecarRegistry;

    public SubtitleTrackService(
            SubtitleTrackRepository trackRepository,
            MediaItemRepository mediaItemRepository,
            EpisodeRepository episodeRepository,
            SubtitleUploadValidator uploadValidator,
            SrtToVttConverter converter,
            SubtitleStorage storage,
            SidecarTrackRegistry sidecarRegistry) {
        this.trackRepository = trackRepository;
        this.mediaItemRepository = mediaItemRepository;
        this.episodeRepository = episodeRepository;
        this.uploadValidator = uploadValidator;
        this.converter = converter;
        this.storage = storage;
        this.sidecarRegistry = sidecarRegistry;
    }

    @Transactional(readOnly = true)
    public List<SubtitleTrackResponse> listForMediaItem(long mediaItemId) {
        if (!mediaItemRepository.existsById(mediaItemId)) {
            throw new SubtitleNotFoundException("Media item not found: " + mediaItemId);
        }
        return trackRepository.findByMediaItemIdOrderByIdAsc(mediaItemId).stream()
                .map(SubtitleTrackResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SubtitleTrackResponse> listForEpisode(long episodeId) {
        if (!episodeRepository.existsById(episodeId)) {
            throw new SubtitleNotFoundException("Episode not found: " + episodeId);
        }
        return trackRepository.findByEpisodeIdOrderByIdAsc(episodeId).stream()
                .map(SubtitleTrackResponse::from)
                .toList();
    }

    public List<SubtitleTrackResponse> listForMediaSourceItem(long fileId) {
        return sidecarRegistry.listByMediaSourceItemId(fileId);
    }

    @Transactional
    public SubtitleTrackResponse upload(
            MultipartFile file,
            Long mediaItemId,
            Long episodeId,
            String languageCode,
            String label) {
        final byte[] rawBytes;
        try {
            rawBytes = file.getBytes();
        } catch (IOException e) {
            throw new InvalidSubtitleException("Failed to read uploaded subtitle file", e);
        }
        SubtitleUploadValidator.ValidatedUpload upload = uploadValidator.validate(
                file.getOriginalFilename(), file.getSize(), rawBytes, mediaItemId, episodeId, languageCode, label);

        MediaItemEntity mediaItem = mediaItemId != null
                ? mediaItemRepository.findById(mediaItemId)
                        .orElseThrow(() -> new SubtitleNotFoundException("Media item not found: " + mediaItemId))
                : null;
        EpisodeEntity episode = episodeId != null
                ? episodeRepository.findById(episodeId)
                        .orElseThrow(() -> new SubtitleNotFoundException("Episode not found: " + episodeId))
                : null;

        byte[] vttBytes = converter.toWebVtt(upload.originalFilename(), upload.content());
        String checksum = Checksums.sha256Hex(vttBytes);
        String storageKey = storage.save(vttBytes);
        try {
            SubtitleTrackEntity saved = trackRepository.saveAndFlush(SubtitleTrackEntity.userUpload(
                    mediaItem,
                    episode,
                    upload.languageCode(),
                    upload.label(),
                    storageKey,
                    upload.originalFilename(),
                    checksum));
            return SubtitleTrackResponse.from(saved);
        } catch (RuntimeException e) {
            storage.delete(storageKey);
            throw e;
        }
    }

    @Transactional(readOnly = true)
    public SubtitleTrackMetadata getMetadata(long trackId) {
        SubtitleTrackEntity track = trackRepository.findById(trackId)
                .orElseThrow(() -> new SubtitleNotFoundException("Subtitle track not found: " + trackId));
        return new SubtitleTrackMetadata(track.getId(), track.getChecksum(), track.getStorageKey());
    }

    public byte[] loadContent(SubtitleTrackMetadata metadata) {
        return storage.load(metadata.storageKey());
    }

    @Transactional
    public void delete(long trackId) {
        SubtitleTrackEntity track = trackRepository.findById(trackId)
                .orElseThrow(() -> new SubtitleNotFoundException("Subtitle track not found: " + trackId));
        trackRepository.delete(track);
        try {
            storage.delete(track.getStorageKey());
        } catch (RuntimeException e) {
            log.warn("Deleted subtitle track {} but failed to remove storage file {}", trackId, track.getStorageKey(), e);
        }
    }

    public record SubtitleTrackMetadata(long trackId, String checksum, String storageKey) {
    }
}
