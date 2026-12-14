package com.ensub.media.api.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateLibraryFolderRequest(@NotBlank String path) {
}
