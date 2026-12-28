import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { DevDocsLink } from '../../bots/components/DevDocsLink'
import { useNow } from '../../disappearing/hooks/useNow'
import { useTokensStore } from '../store/tokensStore'
import { CreateToken } from './CreateToken'
import { TokenList } from './TokenList'

const MINUTE = 60_000

function Tokens() {
  const { status, tokens, load, remove } = useTokensStore()
  const now = useNow(MINUTE)
  if (status === 'loading') return <ActivityIndicator accessibilityLabel="Carregando…" color={colors.interactiveNormal} />
  if (status === 'error') return <LoadFailed text="Não deu para carregar. Confira a internet e tente de novo." onRetry={() => void load()} />
  return (
    <>
      <TokenList tokens={tokens} now={now} onRemove={remove} />
      <CreateToken />
    </>
  )
}

/** Tokens pessoais: um programa da pessoa usa a Salinha pela conta dela. */
export function PersonalTokensSection() {
  useEffect(() => void useTokensStore.getState().load(), [])
  return (
    <View style={styles.section}>
      <Text style={styles.text}>Um token deixa um programa seu usar a Salinha pela sua conta, só com as permissões que você marcar.</Text>
      <DevDocsLink page="api" title="Ver a referência da API" />
      <Tokens />
    </View>
  )
}

const styles = StyleSheet.create({ section: { gap: spacing.md }, text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 } })
