import type { VideoMimeType, VideoSrc } from '@vidstack/react'

export type SupportedVideoMimeType = VideoMimeType | 'video/x-matroska'

const PLAYABLE_VIDEO_MIMES = new Set<string>([
  'video/mp4',
  'video/webm',
  'video/x-matroska',
  'video/3gp',
  'video/ogg',
  'video/avi',
  'video/mpeg',
])

export function resolveVideoMimeType(
  fileName: string,
  fileMimeType = '',
): SupportedVideoMimeType {
  const mime = fileMimeType.toLowerCase()
  if (PLAYABLE_VIDEO_MIMES.has(mime)) {
    return mime as SupportedVideoMimeType
  }

  const extension = /\.([a-z0-9]+)$/i.exec(fileName.trim())?.[1]?.toLowerCase()
  switch (extension) {
    case 'mkv':
      return 'video/x-matroska'
    case 'webm':
      return 'video/webm'
    case 'ogg':
    case 'ogv':
      return 'video/ogg'
    case 'avi':
      return 'video/avi'
    case 'mpg':
    case 'mpeg':
      return 'video/mpeg'
    default:
      return 'video/mp4'
  }
}

function toVidstackSource(src: string, type: SupportedVideoMimeType): VideoSrc {
  return { src, type: type as VideoMimeType }
}

export function createVideoSource(file: File, objectUrl: string): VideoSrc {
  return toVidstackSource(objectUrl, resolveVideoMimeType(file.name, file.type))
}

export function createStreamVideoSource(url: string, fileName: string): VideoSrc {
  return toVidstackSource(url, resolveVideoMimeType(fileName))
}
