import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import { useSalinhasSettings } from '../hooks/useSalinhasSettings'
import { Chip } from './Chip'

const SWITCH_LABEL = 'Participar de Salinhas em Jogo'
const HELP = 'Os membros podem publicar vagas e desafios para outros servidores, e as partidas dos outros aparecem para eles.'

const NONE: Channel[] = []

/** O canal em que os convites de outros servidores aparecem ("" = o padrão). */
function InviteChannel({ value, channels, onChange }: { value: string; channels: Channel[]; onChange: (id: string) => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Canal dos convites</Text>
      <View style={styles.chips}>
        <Chip label="Primeiro canal de texto (padrão)" selected={value === ''} onPress={() => onChange('')} />
        {channels.map((c) => (
          <Chip key={c.id} label={`# ${c.name}`} selected={value === c.id} onPress={() => onChange(c.id)} />
        ))}
      </View>
      <Text style={styles.foot}>Onde o Salinha Bot avisa quando outro servidor abre vagas ou lança um desafio.</Text>
    </View>
  )
}

/** Seção "Salinhas em Jogo" das configurações do servidor (Gerenciar servidor). */
export function SalinhasEmJogoSection({ serverId }: { serverId: string }) {
  const { settings, saving, save } = useSalinhasSettings(serverId)
  const channels = useServersStore((s) => s.channelsByServer[serverId]) ?? NONE
  const enabled = settings?.enabled ?? null
  const text = channels.filter((c) => c.type === 'text' && !c.is_system)
  return (
    <View style={styles.section}>
      <SwitchRow title={SWITCH_LABEL} description={HELP} value={enabled ?? true} disabled={enabled === null || saving} onChange={(on) => save({ enabled: on })} />
      {settings && enabled ? <InviteChannel value={settings.post_channel_id ?? ''} channels={text} onChange={(id) => save({ post_channel_id: id })} /> : null}
      {enabled === false ? (
        <View accessibilityLiveRegion="polite" style={styles.warn}>
          <Text style={styles.warnTitle}>Fora de Salinhas em Jogo.</Text>
          <Text style={styles.text}>As partidas já publicadas por aqui saem do painel e quem confirmou presença recebe um aviso do Salinha Bot.</Text>
        </View>
      ) : (
        <View style={styles.points}>
          <Text style={styles.text}>Quem aceita uma vaga ou um duelo daqui entra como convidado só na call da partida, sem virar membro.</Text>
          <Text style={styles.text}>O acesso do convidado acaba sozinho no fim da partida.</Text>
        </View>
      )}
      <Text style={styles.foot}>Só quem tem a permissão Gerenciar servidor muda essa opção. Ela já vem ligada em todos os servidores.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  field: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  warn: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(252,181,41,0.35)', backgroundColor: 'rgba(252,181,41,0.10)' },
  warnTitle: { color: colors.textWarning, fontSize: fontSize.sm, fontWeight: '700' },
  points: { gap: spacing.sm },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  foot: { color: colors.textMuted, fontSize: fontSize.xs }
})
