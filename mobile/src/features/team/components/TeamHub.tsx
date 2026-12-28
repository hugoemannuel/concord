import { Ionicons } from '@expo/vector-icons'
import { useRouter, type Href } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { colors, radius, veil } from '../../../shared/theme/tokens'
import { useHubStats } from '../hooks/useHubStats'
import { adminRoute, observabilityRoute, TEAM_BOTS_ROUTE, TEAM_PLUGINS_ROUTE, TEAM_REPORTS_ROUTE } from '../lib/teamArea'
import { LinkRow, Tags } from './kit/Blocks'
import { Notice } from './kit/LoadPane'
import { ScrollPane } from './kit/ScrollPane'

interface HubCard {
  title: string
  description: string
  icon: keyof typeof Ionicons.glyphMap
  color: string
  to: Href
  /** Quantas esperam; null enquanto não se sabe. */
  stat?: string | null
}

function CardIcon({ name, color }: { name: HubCard['icon']; color: string }) {
  return (
    <View style={styles.icon}>
      <Ionicons name={name} size={24} color={color} />
    </View>
  )
}

/** Tela inicial da área do time: ferramenta nova = um cartão aqui. */
export function TeamHub() {
  const router = useRouter()
  const stats = useHubStats()

  const cards: HubCard[] = [
    { title: 'Painel do time', description: 'Números, contas, servidores, comunicados, avisos e auditoria.', icon: 'settings-outline', color: colors.textBrand, to: adminRoute() },
    { title: 'Denúncias', description: 'Analise denúncias de mensagens e perfis enviadas para a equipe.', icon: 'flag-outline', color: colors.textDanger, to: TEAM_REPORTS_ROUTE, stat: stats.reports },
    { title: 'Plugins', description: 'Aprove os da vitrine, veja as denúncias e tire do ar.', icon: 'extension-puzzle-outline', color: colors.textWarning, to: TEAM_PLUGINS_ROUTE, stat: stats.plugins },
    { title: 'Bots da vitrine', description: 'Aprove ou recuse os bots que pediram para aparecer.', icon: 'hardware-chip-outline', color: colors.textLink, to: TEAM_BOTS_ROUTE, stat: stats.bots },
    { title: 'Observabilidade', description: 'Lives, chamadas, servidor, erros e alertas.', icon: 'stats-chart-outline', color: colors.textPositive, to: observabilityRoute() }
  ]

  return (
    <ScrollPane busy={stats.busy} onReload={stats.reload}>
      <Notice>As ferramentas do time da Salinha. Só o time vê esta área.</Notice>
      {cards.map((c) => (
        <LinkRow key={c.title} title={c.title} detail={c.description} left={<CardIcon name={c.icon} color={c.color} />} extra={c.stat ? <Tags items={[c.stat]} /> : null} onPress={() => router.push(c.to)} />
      ))}
    </ScrollPane>
  )
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: veil(0.05) }
})
