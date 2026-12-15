package com.ensub.media.api;

import com.ensub.media.api.dto.CreateLibraryFolderRequest;
import com.ensub.media.api.dto.LibraryFolderResponse;
import com.ensub.media.api.dto.MediaFilePageResponse;
import com.ensub.media.api.dto.LibraryUploadResponse;
import com.ensub.media.api.dto.ScanResultResponse;
import com.ensub.media.service.LibraryFolderService;
import com.ensub.media.service.LibraryUploadService;
import com.ensub.media.service.MediaFileService;
import com.ensub.media.service.MediaStreamService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.ResourceRegion;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/library")
public class LibraryController {

    private final LibraryFolderService folderService;
    private final MediaFileService fileService;
    private final MediaStreamService streamService;
    private final LibraryUploadService uploadService;

    public LibraryController(
            LibraryFolderService folderService,
            MediaFileService fileService,
            MediaStreamService streamService,
            LibraryUploadService uploadService) {
        this.folderService = folderService;
        this.fileService = fileService;
        this.streamService = streamService;
        this.uploadService = uploadService;
    }

    @GetMapping("/folders")
    public List<LibraryFolderResponse> listFolders() {
        return folderService.listFolders();
    }

    @PostMapping("/folders")
    public ResponseEntity<LibraryFolderResponse> addFolder(@Valid @RequestBody CreateLibraryFolderRequest request) {
        LibraryFolderResponse created = folderService.addFolder(request.path());
        URI location = URI.create("/api/library/folders/" + created.id());
        return ResponseEntity.created(location).body(created);
    }

    @DeleteMapping("/folders/{folderId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteFolder(@PathVariable long folderId) {
        folderService.deleteFolder(folderId);
    }

    @PostMapping("/folders/{folderId}/scan")
    public ScanResultResponse scanFolder(@PathVariable long folderId) {
        return ScanResultResponse.from(folderService.scanFolder(folderId));
    }

    @GetMapping("/files")
    public MediaFilePageResponse listFiles(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return fileService.listFiles(page, size);
    }

    @GetMapping(value = "/files/{fileId}/stream", headers = "!Range")
    public ResponseEntity<Resource> streamFullFile(@PathVariable long fileId) {
        return streamService.buildFullResponse(fileId);
    }

    @GetMapping(value = "/files/{fileId}/stream", headers = "Range")
    public ResponseEntity<ResourceRegion> streamPartialFile(
            @PathVariable long fileId,
            @RequestHeader(HttpHeaders.RANGE) String rangeHeader) {
        return streamService.buildRangeResponse(fileId, rangeHeader);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<LibraryUploadResponse> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("folderId") long folderId,
            @RequestParam(value = "subdir", required = false) String subdir) {
        LibraryUploadService.UploadOutcome outcome = uploadService.upload(file, folderId, subdir);
        LibraryUploadResponse body = outcome.response();
        if (!outcome.created()) {
            return ResponseEntity.ok(body);
        }
        String location = body.fileId() != null
                ? (body.videoFileId() != null && body.fileType().equals("VIDEO")
                        ? "/api/library/files/" + body.fileId() + "/stream"
                        : "/api/library/files/" + body.fileId() + "/subtitles")
                : "/api/library/folders";
        return ResponseEntity.created(URI.create(location)).body(body);
    }
}
