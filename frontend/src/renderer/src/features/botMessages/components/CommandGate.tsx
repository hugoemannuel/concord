import { useEffect, useRef, type ReactNode } from 'react'
import { hasFinePointer } from '../../chat/lib/composerFocus'
import { useCommandFormStore } from '../store/commandFormStore'
import CommandFormCard from './CommandFormCard'

/** Enquanto um comando de bot é preenchido, o formulário fica no lugar do campo de mensagem. */
export default function CommandGate({
  room,
  serverId,
  inputRef,
  children
}: {
  room: string
  serverId?: string
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  children: ReactNode
}): React.JSX.Element {
  const form = useCommandFormStore((s) => s.byRoom[room])
  const open = form !== undefined
  const wasOpen = useRef(false)
  // Fechou: o cursor volta para a mensagem (no toque não, para o teclado não reabrir).
  useEffect(() => {
    if (wasOpen.current && !open && hasFinePointer(window)) inputRef.current?.focus()
    wasOpen.current = open
  }, [open, inputRef])
  if (!form) return <>{children}</>
  return (
    <CommandFormCard
      key={`${room}:${form.bot.id}:${form.command.name}`}
      room={room}
      serverId={serverId}
      form={form}
    />
  )
}
