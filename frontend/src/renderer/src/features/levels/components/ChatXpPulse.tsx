import { BoltIcon } from '../../../shared/ui/icons'
import { useChatXpToastStore, type ChatXpPulseEntry } from '../store/chatXpToastStore'

export function ChatXpPulseView({ entry }: { entry?: ChatXpPulseEntry }): React.JSX.Element | null {
  if (!entry) return null

  return (
    <div
      key={entry.id}
      aria-hidden="true"
      className="pointer-events-none absolute right-2 bottom-full z-10 mb-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-brand/25 bg-surface-raised/95 px-2 py-0.5 text-ds-xs font-semibold tabular-nums text-brand shadow-sm backdrop-blur-sm motion-safe:animate-pulse"
    >
      <BoltIcon size={12} className="shrink-0" />
      <span>+{entry.xp} XP</span>
    </div>
  )
}

/**
 * Feedback discreto ("+5 XP") acima do canto direito do compositor quando a
 * mensagem na sala atual rende XP de chat. Decorativo: não rouba foco nem
 * desloca o layout.
 */
function ChatXpPulse({ room }: { room: string }): React.JSX.Element | null {
  const entry = useChatXpToastStore((s) => s.byRoom[room])
  return <ChatXpPulseView entry={entry} />
}

export default ChatXpPulse
