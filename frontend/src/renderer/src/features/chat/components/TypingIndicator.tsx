import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '../../auth/store/authStore'
import { useTypingStore } from '../store/typingStore'
import { useServerNicknames } from '../../servers/hooks/useServerNames'
import { soloTypingStyle, typersIn } from '../lib/typing'
import TypingLine from '../../typingStyle/components/TypingLine'
import { serverDisplayName } from '../../servers/lib/serverNames'

/**
 * Linha "Fulano está digitando…" embaixo do campo. A altura fica reservada
 * mesmo vazia, para o chat não pular quando ela aparece. Num canal de
 * servidor (serverId), quem tem apelido aparece pelo apelido. Uma pessoa só
 * aparece com a animação e a frase que escolheu (docs/adr/0118).
 */
function TypingIndicator({
  room,
  serverId
}: {
  room: string
  serverId?: string
}): React.JSX.Element {
  const meId = useAuthStore((s) => s.user?.id)
  const nicknames = useServerNicknames(serverId)
  // Só os nomes desta sala: aviso em outra sala (ou renovação sem mudança)
  // não redesenha a linha.
  const names = useTypingStore(
    useShallow((s) =>
      typersIn(s.byRoom, room, meId).map((t) =>
        serverDisplayName({ nickname: nicknames?.[t.userId] }, { display_name: t.name })
      )
    )
  )
  const style = useTypingStore(useShallow((s) => soloTypingStyle(typersIn(s.byRoom, room, meId))))

  return (
    <div
      aria-live="polite"
      className="flex h-6 min-w-0 items-center gap-1.5 px-1 text-ds-sm text-muted"
    >
      <TypingLine names={names} style={style} />
    </div>
  )
}

export default TypingIndicator
