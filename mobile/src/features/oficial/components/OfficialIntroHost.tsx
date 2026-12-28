import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { OfficialServer } from '../api/officialServer'
import { COMING_BACK, officialErrorMessage } from '../lib/officialCopy'
import { useOfficialServerStore } from '../store/officialServerStore'

const membersText = (count: number): string => (count === 1 ? '1 pessoa' : `${count.toLocaleString('pt-BR')} pessoas`)

/** Fechar é continuar: a pessoa já está dentro, e sair fica sempre no menu do servidor. */
function OfficialIntroSheet({ server }: { server: OfficialServer }) {
  const [busy, setBusy] = useState<'stay' | 'leave' | null>(null)
  const setIntroOpen = useOfficialServerStore((s) => s.setIntroOpen)
  useEffect(() => {
    setIntroOpen(true)
    return () => setIntroOpen(false)
  }, [setIntroOpen])

  const answer = async (choice: 'stay' | 'leave'): Promise<void> => {
    setBusy(choice)
    try {
      await useOfficialServerStore.getState().answer(choice === 'stay')
      if (choice === 'stay') return
      useServersStore.getState().removeServer(server.server_id)
      showToast(`Você saiu de ${server.name}. ${COMING_BACK}`)
    } catch (err) {
      setBusy(null)
      showToast(officialErrorMessage(err, 'Não foi possível responder agora. Tente de novo.'), 'error')
    }
  }

  return (
    <ModalSheet title="Este é o servidor oficial da Salinha" onClose={busy ? undefined : () => void answer('stay')}>
      <View style={styles.server}>
        <Avatar name={server.name} uri={server.icon_url} size={64} square />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={styles.name}>
            {server.name}
          </Text>
          <Text style={styles.muted}>{membersText(server.member_count)}</Text>
        </View>
      </View>
      <Text style={styles.body}>Quem cria uma conta na Salinha já entra aqui. É o lugar para achar gente para jogar, tirar dúvidas e saber das novidades primeiro.</Text>
      <Text style={styles.muted}>Se não for para você, pode sair agora. {COMING_BACK}</Text>
      <View style={styles.actions}>
        <Button title="Continuar no servidor" onPress={() => void answer('stay')} loading={busy === 'stay'} disabled={busy !== null} />
        <Button title="Sair do servidor" variant="secondary" onPress={() => void answer('leave')} loading={busy === 'leave'} disabled={busy !== null} />
      </View>
    </ModalSheet>
  )
}

/** Ao abrir o servidor oficial, pergunta se a janela da primeira vez ainda falta e a mostra por cima de tudo. */
export function OfficialIntroHost() {
  // O servidor aberto: quem o anota é a leitura das boas-vindas (useWelcomeLoad).
  const visited = useBoasVindasStore((s) => s.visited)
  const official = useServersStore((s) => s.servers.some((sv) => sv.id === visited && sv.official))
  const server = useOfficialServerStore((s) => s.server)
  const load = useOfficialServerStore((s) => s.load)
  useEffect(() => {
    if (official) void load()
  }, [official, load])
  return official && server?.intro_pending ? <OfficialIntroSheet server={server} /> : null
}

const styles = StyleSheet.create({
  server: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  body: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  actions: { gap: spacing.sm }
})
