import { useMediaPlayer } from '@vidstack/react'
import { Volume2, X } from 'lucide-react'
import { useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from 'cn'
import type { SubtitlePosition } from '../../stores/subtitleSettingsStore'

interface WordCardProps {
  word: string
  subtitlePosition: SubtitlePosition
  onClose: () => void
}

function pickEnglishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((voice) => voice.lang.toLowerCase() === 'en-us') ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
  )
}

export function WordCard({ word, subtitlePosition, onClose }: WordCardProps) {
  const player = useMediaPlayer()
  const portalContainer = player?.el ?? null
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [word])

  const handleSpeak = () => {
    if (!speechSupported) {
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'en-US'
    utterance.rate = 0.9
    const voice = pickEnglishVoice()
    if (voice) {
      utterance.voice = voice
    }
    window.speechSynthesis.speak(utterance)
  }

  return (
    <Dialog
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <DialogContent
        container={portalContainer}
        showOverlay={false}
        showCloseButton={false}
        className={cn(
          'word-card absolute right-4 left-auto z-40 w-80 max-w-[calc(100%-2rem)] translate-x-0 translate-y-0 gap-3 border-border/80 bg-popover/95 p-4 shadow-2xl backdrop-blur-sm sm:max-w-sm',
          subtitlePosition === 'bottom' ? 'top-4 bottom-auto' : 'top-auto bottom-24',
        )}
      >
        <DialogHeader className="flex-row items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <DialogTitle className="word-card__word text-2xl font-semibold break-words">
              {word}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Карточка слова: произношение и перевод
            </DialogDescription>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="word-card__close shrink-0 text-muted-foreground"
                  aria-label="Закрыть карточку"
                >
                  <X />
                </Button>
              </DialogClose>
            </TooltipTrigger>
            <TooltipContent container={portalContainer} side="left" sideOffset={6}>
              Закрыть (Esc)
            </TooltipContent>
          </Tooltip>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="word-card__speak self-start"
                onClick={handleSpeak}
                disabled={!speechSupported}
              >
                <Volume2 data-icon="inline-start" />
                Озвучить (en-US)
              </Button>
            </TooltipTrigger>
            <TooltipContent container={portalContainer} side="bottom" sideOffset={6}>
              {speechSupported
                ? 'Произношение через SpeechSynthesis (en-US)'
                : 'SpeechSynthesis не поддерживается в этом браузере'}
            </TooltipContent>
          </Tooltip>
          <Separator />
          <div className="flex flex-col gap-1.5">
            <Badge variant="outline" className="text-[10px] tracking-wider uppercase">
              Перевод
            </Badge>
            <p className="word-card__translation-placeholder m-0 text-sm text-muted-foreground">
              Перевод появится в этапе 3
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
