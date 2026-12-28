import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { colors } from '../../../shared/theme/tokens'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { TEAM_ROUTE } from '../lib/teamArea'
import { LinkRow } from './kit/Blocks'

/** A entrada da área do time nas Configurações: só existe para o time tech. */
export function TeamEntry() {
  const router = useRouter()
  const isTeam = useAvisosStore((s) => s.canManage)
  if (!isTeam) return null
  return <LinkRow title="Área do time" left={<Ionicons name="construct-outline" size={20} color={colors.textBrand} />} onPress={() => router.push(TEAM_ROUTE)} />
}
