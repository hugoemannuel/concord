import { useEffect } from 'react'
import { ActivityIndicator, Linking } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { openWeb } from '../../../shared/lib/openWeb'
import { colors } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { TextLink } from '../../../shared/ui/TextLink'
import { DOWNLOAD_URL } from '../../servers/lib/inviteLink'
import { useTokensStore } from '../store/tokensStore'
import { CreateToken } from './CreateToken'
import { TokenList } from './TokenList'

/** A página da documentação da API (site/dev). */
const API_DOCS_URL = `${DOWNLOAD_URL}/dev/api/`

function Tokens() {
  const { status, tokens, load, remove } = useTokensStore()
  const now = useNow()
  if (status === 'loading') return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
  if (status === 'error') return <LoadFailed text="Não deu para carregar. Confira a internet e tente de novo." onRetry={() => void load()} />
  return (
    <>
      <TokenList tokens={tokens} now={now} onRemove={remove} />
      <CreateToken />
    </>
  )
}

/** Tokens pessoais, para a seção "Bots e API" das Configurações. Sem props. */
export function PersonalTokensSection() {
  useEffect(() => void useTokensStore.getState().load(), [])
  return (
    <SettingsBlock title="Tokens pessoais" hint="Um token deixa um programa seu usar a Salinha pela sua conta, só com as permissões que você marcar.">
      <TextLink title="Ver a referência da API" onPress={() => openWeb(API_DOCS_URL)} />
      <Tokens />
    </SettingsBlock>
  )
}
