import { useState } from 'react'
import { TextLink } from '../../../../shared/ui/TextLink'
import { Section } from '../../../team/components/kit/Blocks'
import { CodeBlock } from '../../../team/components/kit/CodeBlock'
import { Notice } from '../../../team/components/kit/LoadPane'
import { pickStack } from '../../lib/errorPanelFormat'

function stackNote(translated: boolean, canToggle: boolean): string {
  if (translated) return 'Traduzida pelos source maps.'
  return canToggle ? 'Pilha crua, como chegou do app.' : 'Sem tradução pelos source maps: pilha como chegou.'
}

/** A pilha do erro (traduzida, com a crua a um toque), rolando dentro da própria caixa. */
export function ErrorStack({ stack, translated }: { stack: string; translated: string }) {
  const [raw, setRaw] = useState(false)
  const shown = pickStack({ stack, translated }, raw)
  if (shown.text === '') {
    return (
      <Section title="Pilha">
        <Notice>Sem pilha.</Notice>
      </Section>
    )
  }
  return (
    <Section title="Pilha">
      <Notice>{stackNote(shown.translated, shown.canToggle)}</Notice>
      <CodeBlock label="Pilha do erro" text={shown.text} />
      {shown.canToggle ? <TextLink title={raw ? 'Ver pilha traduzida' : 'Ver pilha crua'} onPress={() => setRaw((r) => !r)} /> : null}
    </Section>
  )
}
