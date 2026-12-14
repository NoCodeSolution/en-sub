package com.ensub.media.service;

import java.time.Instant;

public record ScannedVideoFile(String localPath, long size, Instant modifiedAt) {
}
