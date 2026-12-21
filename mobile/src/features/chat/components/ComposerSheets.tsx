import { ScheduleSheet } from '../../agenda/components/ScheduleSheet'
import type { ScheduleDraft } from '../../agenda/hooks/useScheduleDraft'
import type { CreatePollInput, ExtraMessageData } from '../api/messages'
import type { PickedFile } from '../lib/attachments'
import { AttachMenu } from './AttachMenu'
import { CreatePollSheet } from './CreatePollSheet'
import { MediaPickerSheet } from './MediaPickerSheet'

/** Qual folha do campo está aberta: o "+" dos anexos, a enquete, o horário de enviar ou emojis/GIFs/figurinhas. */
export type ComposerSheet = 'attach' | 'poll' | 'schedule' | 'picker' | null

interface ComposerSheetsProps {
  sheet: ComposerSheet
  setSheet: (sheet: ComposerSheet) => void
  serverId?: string | null
  allowExternalEmojis?: boolean
  onPicked: (files: PickedFile[]) => void
  onCreatePoll?: (input: CreatePollInput) => Promise<void>
  /** "Enviar depois" o que está no campo. */
  schedule: ScheduleDraft
  onEmoji: (emoji: string) => void
  /** GIF e figurinha vão na hora (sem o texto do campo). */
  onSendExtra: (extra: ExtraMessageData) => void
}

/** As folhas que abrem a partir do campo de envio. */
export function ComposerSheets({ sheet, setSheet, serverId, allowExternalEmojis, onPicked, onCreatePoll, schedule, onEmoji, onSendExtra }: ComposerSheetsProps) {
  const close = () => setSheet(null)
  if (sheet === 'attach') {
    return (
      <AttachMenu
        onPicked={onPicked}
        onClose={close}
        onPoll={onCreatePoll ? () => setSheet('poll') : undefined}
        onSchedule={() => setSheet(schedule.allowed() ? 'schedule' : null)}
      />
    )
  }
  if (sheet === 'schedule') return <ScheduleSheet draft={schedule} onClose={close} />
  if (sheet === 'poll' && onCreatePoll) return <CreatePollSheet onCreate={onCreatePoll} onClose={close} />
  if (sheet !== 'picker') return null
  return (
    <MediaPickerSheet
      serverId={serverId}
      allowExternalEmojis={allowExternalEmojis}
      onClose={close}
      onSelectEmoji={onEmoji}
      onSelectGif={(gif) => onSendExtra({ gifUrl: gif.url, gifMetadata: { width: gif.width, height: gif.height, preview_url: gif.preview_url } })}
      onSelectSticker={(sticker) => onSendExtra({ stickerId: sticker.id })}
    />
  )
}
