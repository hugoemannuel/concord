import { useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { serverRoute } from '../../team/lib/teamArea'
import type { ServerSnapshot } from '../api/reports'
import { SensitiveMedia } from './SensitiveMedia'

const membersLabel = (count: number): string => `${count} ${count === 1 ? 'membro' : 'membros'}`

/** Os fatos do retrato em uma linha cada; o que o servidor não tinha não aparece. */
function Facts({ server }: { server: ServerSnapshot }) {
  const facts: [string, string | undefined][] = [
    ['Tag', server.tag],
    ['Traços', server.traits?.join(', ')],
    ['Jogos', server.games?.join(', ')]
  ]
  return facts.map(([label, value]) =>
    value ? (
      <Text key={label} style={styles.muted}>
        {label}: {value}
      </Text>
    ) : null
  )
}

/** O id fica no retrato: continua aqui mesmo se o servidor for apagado. */
function ServerId({ id, exists }: { id: string; exists: boolean }) {
  const router = useRouter()
  return (
    <View style={styles.group}>
      <Text selectable style={styles.code}>
        {id}
      </Text>
      <View style={styles.actions}>
        <Button title="Copiar ID" variant="secondary" onPress={() => void copyText(id, 'Copiado.')} />
        {exists ? <Button title="Ver no painel" variant="secondary" onPress={() => router.push(serverRoute(id))} /> : null}
      </View>
      {exists ? null : <Text style={styles.muted}>Este servidor não existe mais.</Text>}
    </View>
  )
}

interface ServerEvidenceProps {
  server: ServerSnapshot
  sensitive: boolean
  exists: boolean
}

/** O servidor como quem denunciou o via na hora. */
export function ServerEvidence({ server, sensitive, exists }: ServerEvidenceProps) {
  const images: [string, string | null | undefined][] = [
    ['Imagem do servidor denunciado', server.icon_url],
    ['Capa do servidor denunciado', server.banner_url],
    ['Faixa do servidor denunciado', server.strip_url],
    ['Fundo do servidor denunciado', server.theme_url]
  ]
  return (
    <View style={styles.box}>
      <Text style={styles.name}>
        {server.name}
        {server.member_count ? <Text style={styles.muted}> {membersLabel(server.member_count)}</Text> : null}
      </Text>
      {server.limited ? <Text style={styles.muted}>Perfil privado, visto pelo rank: só o nome e a imagem estavam à vista de quem denunciou.</Text> : null}
      <Facts server={server} />
      {server.description ? <Text style={styles.body}>{server.description}</Text> : null}
      {images.map(([label, url]) => (
        <SensitiveMedia key={label} url={url} label={label} sensitive={sensitive} />
      ))}
      <ServerId id={server.server_id} exists={exists} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput, padding: spacing.md, gap: spacing.sm },
  group: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '400' },
  body: { color: colors.textNormal, fontSize: fontSize.sm },
  code: { color: colors.textMuted, fontFamily: 'monospace', fontSize: fontSize.xs }
})
