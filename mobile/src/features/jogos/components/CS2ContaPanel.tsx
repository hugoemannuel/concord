import { useState } from 'react'
import { Input } from '../../../shared/ui/Input'
import type { CS2AccountView } from '../api/cs2'
import { useCS2Store } from '../store/contasDeJogo'
import { ContaPanel } from './ContaPanel'

const ABOUT = ['Informe seu nickname da FACEIT para o resultado dos palpites sair sozinho no CS2. Só valem partidas jogadas na FACEIT; o resultado sai alguns minutos depois que a partida acaba.']

/** Nickname da FACEIT. */
export function CS2ContaPanel({ view }: { view: CS2AccountView }) {
  const { busy, error, save, unlink } = useCS2Store()
  const [nickname, setNickname] = useState(view.nickname)
  return (
    <ContaPanel title="Counter-Strike 2" about={ABOUT} linked={view.linked ? { name: view.nickname, detail: '(FACEIT)' } : null} busy={busy} onSave={() => void save(nickname)} onUnlink={() => void unlink()}>
      <Input label="Nickname da FACEIT" value={nickname} onChangeText={setNickname} autoCapitalize="none" autoCorrect={false} error={error} />
    </ContaPanel>
  )
}
