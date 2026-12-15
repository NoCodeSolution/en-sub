package com.ensub.subtitle.api;

import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.service.SubtitleTrackService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class SubtitleController {

    private final SubtitleTrackService trackService;

    public SubtitleController(SubtitleTrackService trackService) {
        this.trackService = trackService;
    }

    @GetMapping("/api/media-items/{mediaItemId}/subtitles")
    public List<SubtitleTrackResponse> listForMediaItem(@PathVariable long mediaItemId) {
        return trackService.listForMediaItem(mediaItemId);
    }

    @GetMapping("/api/episodes/{episodeId}/subtitles")
    public List<SubtitleTrackResponse> listForEpisode(@PathVariable long episodeId) {
        return trackService.listForEpisode(episodeId);
    }

    @GetMapping("/api/subtitles/{trackId}/content")
    public ResponseEntity<byte[]> getContent(
            @PathVariable long trackId,
            HttpServletRequest request,
            HttpServletResponse response) {
        SubtitleTrackService.SubtitleTrackMetadata metadata = trackService.getMetadata(trackId);
        String etag = metadata.checksum() != null ? "\"" + metadata.checksum() + "\"" : null;

        if (etag != null && new ServletWebRequest(request, response).checkNotModified(etag)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED)
                    .header(HttpHeaders.CACHE_CONTROL, "private")
                    .eTag(etag)
                    .build();
        }
        byte[] content = trackService.loadContent(metadata);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/vtt; charset=UTF-8"))
                .header(HttpHeaders.CACHE_CONTROL, "private")
                .eTag(etag)
                .contentLength(content.length)
                .body(content);
    }

    @PostMapping(value = "/api/subtitles/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SubtitleTrackResponse> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "mediaItemId", required = false) Long mediaItemId,
            @RequestParam(value = "episodeId", required = false) Long episodeId,
            @RequestParam("languageCode") String languageCode,
            @RequestParam(value = "label", required = false) String label) {
        SubtitleTrackResponse created = trackService.upload(file, mediaItemId, episodeId, languageCode, label);
        URI location = URI.create("/api/subtitles/" + created.id() + "/content");
        return ResponseEntity.created(location).body(created);
    }

    @DeleteMapping("/api/subtitles/{trackId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long trackId) {
        trackService.delete(trackId);
    }
}
