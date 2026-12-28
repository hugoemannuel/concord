import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { useGoBack } from '../../../shared/hooks/useGoBack'
import { useTeamAccess } from '../hooks/useTeamAccess'
import { Loading, Notice } from './kit/LoadPane'
import { TeamScreen } from './kit/TeamScreen'

interface TeamPageProps {
  title: string
  /** Botão à direita do título. */
  right?: ReactNode
  children: ReactNode
}

/** Tela da área do time. Quem não é do time vê "Página não encontrada.", sem o nome da tela. */
export function TeamPage({ title, right, children }: TeamPageProps) {
  const back = useGoBack()
  const { access, retry } = useTeamAccess()
  if (access === 'ok') {
    return (
      <TeamScreen title={title} right={right} onBack={back}>
        {children}
      </TeamScreen>
    )
  }
  return (
    <TeamScreen title="" onBack={back}>
      <View style={styles.body}>
        {access === 'loading' ? <Loading /> : null}
        {access === 'not-found' ? <Notice>Página não encontrada.</Notice> : null}
        {access === 'error' ? <LoadFailed text="Não foi possível carregar o painel." onRetry={retry} /> : null}
      </View>
    </TeamScreen>
  )
}

const styles = StyleSheet.create({ body: { padding: spacing.lg } })
