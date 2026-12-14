import type { VideoMimeType, VideoSrc } from '@vidstack/react'

const PLAYABLE_VIDEO_MIMES = new Set<string>([
  'video/mp4',
  'video/webm',
  'video/3gp',
  'video/ogg',
  'video/avi',
  'video/mpeg',
])

export function createVideoSource(file: File, objectUrl: string): VideoSrc {
  const mime = file.type.toLowerCase()
  if (PLAYABLE_VIDEO_MIMES.has(mime)) {
    return { src: objectUrl, type: mime as VideoMimeType }
  }

  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase()
  switch (extension) {
    case 'webm':
    case 'mkv':
      return { src: objectUrl, type: 'video/webm' }
    case 'ogg':
    case 'ogv':
      return { src: objectUrl, type: 'video/ogg' }
    case 'avi':
      return { src: objectUrl, type: 'video/avi' }
    case 'mpg':
    case 'mpeg':
      return { src: objectUrl, type: 'video/mpeg' }
    default:
      return { src: objectUrl, type: 'video/mp4' }
  }
}
