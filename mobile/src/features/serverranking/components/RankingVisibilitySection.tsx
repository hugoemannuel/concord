import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { ServerName, ServerRankIcon } from '../../ranking/components/ServerRankingList'
import { formatXp } from '../../ranking/lib/ranking'
import { ServerLevelPill } from '../../serverlevel/components/ServerLevelChip'
import { useServerLevel } from '../../serverlevel/hooks/useServerLevel'
import { fetchRankingVisibility, setRankingVisibility } from '../api/rankingVisibility'
import { saveVisibility } from '../lib/rankingVisibility'

const SWITCH_LABEL = 'Mostrar nome e ícone no rank global'
const HELP =
  'O servidor sempre entra no rank pelo nível. Com esta opção desligada, quem não é membro vê o servidor como Servidor oculto, sem nome nem ícone. Os membros continuam vendo normal.'

interface ServerLite {
  id: string
  name: string
  icon_url?: string | null
}

function Preview({ server, hidden }: { server: ServerLite; hidden: boolean }) {
  const entry = { hidden, name: server.name, icon_url: server.icon_url ?? null }
  // Enquanto o nível não chega, vale o de um servidor novo.
  const { level, xp } = useServerLevel(server.id) ?? { level: 1, xp: 0 }
  return (
    <View style={styles.preview}>
      <Text style={styles.previewTitle}>Como quem não é membro vê no rank</Text>
      <View style={styles.previewRow}>
        <ServerRankIcon entry={entry} size={40} />
        <ServerName entry={entry} style={styles.previewName} />
        <Text style={styles.previewXp}>{formatXp(xp)}</Text>
        <ServerLevelPill level={level} />
      </View>
    </View>
  )
}

/** Seção "Rank global" das configurações do servidor (Gerenciar servidor). */
export function RankingVisibilitySection({ server }: { server: ServerLite }) {
  const [show, setShow] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    fetchRankingVisibility(server.id)
      .then((v) => alive && setShow(v.show))
      .catch((err) => console.error('[rankingVisibility] load error:', err))
    return () => {
      alive = false
    }
  }, [server.id])

  const change = async (next: boolean): Promise<void> => {
    const before = show ?? true
    setShow(next)
    setSaving(true)
    setShow(await saveVisibility(before, next, (v) => setRankingVisibility(server.id, v), (m) => showToast(m, 'error')))
    setSaving(false)
  }

  return (
    <View style={styles.section}>
      <SwitchRow title={SWITCH_LABEL} description={HELP} value={show ?? true} disabled={show === null || saving} onChange={(v) => void change(v)} />
      <Preview server={server} hidden={show === false} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  preview: { gap: spacing.sm },
  previewTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  previewXp: { color: colors.textMuted, fontSize: fontSize.xs },
  previewName: { flex: 1, fontSize: fontSize.sm, fontWeight: '600' }
})
