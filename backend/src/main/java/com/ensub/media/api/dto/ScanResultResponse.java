package com.ensub.media.api.dto;

import com.ensub.media.service.ScanResult;

public record ScanResultResponse(int found, int added, int updated, int missing) {

    public static ScanResultResponse from(ScanResult result) {
        return new ScanResultResponse(result.found(), result.added(), result.updated(), result.missing());
    }
}
