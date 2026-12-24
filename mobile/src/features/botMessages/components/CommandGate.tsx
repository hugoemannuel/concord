import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useCommandFormStore } from '../store/commandFormStore'
import { CommandFormCard } from './CommandFormCard'

interface CommandGateProps {
  room: string
  serverId?: string
  /** A mensagem que está sendo respondida ou editada. */
  replying?: string
  children: ReactNode
}

/**
 * Enquanto um comando de bot é preenchido, o formulário fica no lugar do campo de mensagem. O campo continua montado,
 * só escondido: anexos e resposta em andamento não se perdem.
 */
export function CommandGate({ room, serverId, replying, children }: CommandGateProps) {
  const form = useCommandFormStore((s) => s.byRoom[room])
  // Passou a responder ou editar: é no campo de mensagem que isso acontece, então ele volta.
  useEffect(() => {
    if (replying) useCommandFormStore.getState().close(room)
  }, [replying, room])
  return (
    <>
      <View style={form ? styles.hidden : styles.shown}>{children}</View>
      {form ? <CommandFormCard key={form.id} room={room} serverId={serverId} form={form} /> : null}
    </>
  )
}

const styles = StyleSheet.create({ hidden: { display: 'none' }, shown: { flexShrink: 1 } })
