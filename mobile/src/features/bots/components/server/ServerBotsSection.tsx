import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { TextLink } from '../../../../shared/ui/TextLink'
import { listInstalledBots, type InstalledBot } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { botIdFromInput } from '../../lib/addBotLink'
import { useBotInstallsStore } from '../../store/botInstallsStore'
import { BotDirectory } from '../directory/BotDirectory'
import { LoadGate } from '../LoadGate'
import { Panel } from '../Panel'
import { InstalledBotRow } from './InstalledBotRow'

/** "Tem o link de um bot?": cola e abre a confirmação já com este servidor. */
function AddByLink({ onAdd }: { onAdd: (botId: string) => void }) {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const submit = (): void => {
    const id = botIdFromInput(text)
    setWrong(!id)
    if (!id) return
    setText('')
    onAdd(id)
  }
  return (
    <>
      <Input
        label="Link do bot"
        placeholder="https://…/bots/…/adicionar"
        value={text}
        error={wrong ? 'Não é um link de bot.' : null}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onChangeText={setText}
        onSubmitEditing={submit}
      />
      <Button title="Adicionar pelo link" variant="secondary" disabled={!text.trim()} onPress={submit} />
    </>
  )
}

interface InstalledListProps {
  serverId: string
  perms: number
  list: InstalledBot[]
  onChange: (next: (list: InstalledBot[]) => InstalledBot[]) => void
}

function InstalledList({ serverId, perms, list, onChange }: InstalledListProps) {
  if (list.length === 0) return <Text style={styles.muted}>Nenhum bot neste servidor ainda.</Text>
  return (
    <>
      {list.map((item) => (
        <InstalledBotRow
          key={item.bot.id}
          serverId={serverId}
          item={item}
          perms={perms}
          onSaved={(saved) => onChange((now) => now.map((i) => (i.bot.id === saved.bot.id ? saved : i)))}
          onRemoved={(id) => onChange((now) => now.filter((i) => i.bot.id !== id))}
        />
      ))}
    </>
  )
}

/** Configurações do servidor → Bots: os instalados e como pôr mais um. */
export function ServerBotsSection({ serverId, perms }: { serverId: string; perms: number }) {
  const router = useRouter()
  const version = useBotInstallsStore((s) => s.version)
  const [seen] = useState(version)
  const installed = useLoad(serverId, () => listInstalledBots(serverId))
  const { reload } = installed
  // Voltou da confirmação com um bot a mais.
  useEffect(() => {
    if (version !== seen) reload()
  }, [version, seen, reload])
  const add = (botId: string): void => router.push({ pathname: '/bots/[botId]/adicionar', params: { botId, servidor: serverId } })

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Neste servidor
      </Text>
      <LoadGate state={installed} failedText="Não foi possível carregar os bots deste servidor.">
        {(list) => <InstalledList serverId={serverId} perms={perms} list={list} onChange={installed.change} />}
      </LoadGate>
      <Panel title="Adicionar um bot">
        <AddByLink onAdd={add} />
        <TextLink title="Quer um só seu? Crie o seu bot" onPress={() => router.push('/configuracoes/bots')} />
      </Panel>
      <Text accessibilityRole="header" style={styles.title}>
        Vitrine
      </Text>
      <BotDirectory onAdd={add} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
