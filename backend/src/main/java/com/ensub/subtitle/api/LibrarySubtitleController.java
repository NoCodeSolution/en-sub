package com.ensub.subtitle.api;

import com.ensub.subtitle.api.dto.SubtitleTrackResponse;
import com.ensub.subtitle.service.SidecarSubtitleScanner;
import java.util.List;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/library/files")
public class LibrarySubtitleController {

    private final SidecarSubtitleScanner sidecarScanner;

    public LibrarySubtitleController(SidecarSubtitleScanner sidecarScanner) {
        this.sidecarScanner = sidecarScanner;
    }

    @PostMapping("/{fileId}/subtitles/scan-sidecar")
    public List<SubtitleTrackResponse> scanSidecar(
            @PathVariable long fileId,
            @RequestParam(value = "language", required = false) String language) {
        return sidecarScanner.scanSidecar(fileId, language);
    }
}
