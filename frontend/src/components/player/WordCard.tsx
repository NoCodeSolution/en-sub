import { Volume2, X } from 'lucide-react'
import { useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
    <Card
      role="dialog"
      aria-label={`Карточка слова ${word}`}
      className={cn(
        'word-card absolute right-4 z-20 w-80 max-w-[calc(100%-2rem)] gap-3 border-border/80 bg-popover/95 py-4 shadow-2xl backdrop-blur-sm',
        subtitlePosition === 'bottom' ? 'top-4' : 'bottom-20',
      )}
    >
      <CardHeader className="px-4">
        <CardTitle className="word-card__word text-2xl font-semibold break-words">
          {word}
        </CardTitle>
        <CardAction>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="word-card__close text-muted-foreground"
                aria-label="Закрыть карточку"
                onClick={onClose}
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Закрыть (Esc)</TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4">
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
          <TooltipContent>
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
      </CardContent>
    </Card>
  )
}
