import { Ionicons } from '@expo/vector-icons'
import { useRouter, type Href } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { colors, radius, veil } from '../../../shared/theme/tokens'
import { salinhaReportsStat } from '../../reports/lib/reportsStat'
import { useSalinhaReportsStore } from '../../reports/store/salinhaReportsStore'
import { adminRoute, observabilityRoute, TEAM_REPORTS_ROUTE } from '../lib/teamArea'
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
  const reportsStat = useSalinhaReportsStore((s) => salinhaReportsStat(s.summaryLoaded, s.openCount))
  const load = (): void => void useSalinhaReportsStore.getState().loadSummary()
  useEffect(load, [])

  const cards: HubCard[] = [
    { title: 'Painel do time', description: 'Números, contas, servidores, comunicados, avisos e auditoria.', icon: 'settings-outline', color: colors.textBrand, to: adminRoute() },
    { title: 'Denúncias', description: 'Analise denúncias de mensagens e perfis enviadas para a equipe.', icon: 'flag-outline', color: colors.textDanger, to: TEAM_REPORTS_ROUTE, stat: reportsStat },
    { title: 'Observabilidade', description: 'Lives, chamadas, servidor, erros e alertas.', icon: 'stats-chart-outline', color: colors.textPositive, to: observabilityRoute() }
  ]

  return (
    <ScrollPane busy={false} onReload={load}>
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
