import { useState } from 'react'
import { BotScreenFrame } from '../../bots/components/BotScreenFrame'
import { LoadGate } from '../../bots/components/LoadGate'
import { Panel } from '../../bots/components/Panel'
import { ServerChooser } from '../../bots/components/quickstart/ServerChooser'
import { useInstallTargets } from '../../bots/hooks/useInstallTargets'
import { useMyBot } from '../../bots/hooks/useMyBot'
import { chosenTarget } from '../../bots/lib/installPlan'
import { RulesEditor } from './RulesEditor'

interface RulesScreenProps {
  botId: string
  /** O servidor escolhido na ficha do bot. */
  wanted: string | null
  onBack: () => void
  onAdd: (serverId: string) => void
}

/** As regras de um bot meu, com o servidor de onde saem os canais e cargos. */
export function RulesScreen({ botId, wanted, onBack, onAdd }: RulesScreenProps) {
  const state = useMyBot(botId)
  const targets = useInstallTargets(botId)
  const [picked, setPicked] = useState(wanted)
  const target = chosenTarget(targets.data, picked)
  const bot = state.data
  if (!bot) {
    return (
      <BotScreenFrame title="Bot" onBack={onBack}>
        <LoadGate state={state} failedText="Não foi possível abrir este bot.">
          {() => null}
        </LoadGate>
      </BotScreenFrame>
    )
  }
  return (
    <RulesEditor bot={bot} serverId={target?.id ?? null} onBack={onBack}>
      <Panel title="Onde ele vai ficar" hint="Escolha um servidor que você gerencia.">
        <ServerChooser bot={bot} targets={targets} target={target} onPick={setPicked} onAdd={onAdd} />
      </Panel>
    </RulesEditor>
  )
}
