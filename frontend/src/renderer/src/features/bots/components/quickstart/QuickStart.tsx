import { useState, type ComponentType } from 'react'
import { ListIcon, SparkleIcon, WrenchIcon, type IconProps } from '../../../../shared/ui/icons'
import type { Bot } from '../../api/bots'
import { useInstallTargets } from '../../hooks/useInstallTargets'
import { chosenTarget } from '../../lib/installPlan'
import { blocked } from '../../store/botsPageStore'
import { useMyBotsStore } from '../../store/myBotsStore'
import Panel from '../Panel'
import TokenBox from '../TokenBox'
import AiPath from './AiPath'
import CodePath from './CodePath'
import NoCodePath from './NoCodePath'
import type { PathId, PathProps } from './paths'
import ServerChooser from './ServerChooser'

interface Path {
  id: PathId
  label: string
  description: string
  icon: ComponentType<IconProps>
  View: ComponentType<PathProps>
}

const PATHS: Path[] = [
  {
    id: 'regras',
    label: 'Sem código',
    description: 'Monte regras: “quando alguém entrar, mande isto”.',
    icon: ListIcon,
    View: NoCodePath
  },
  {
    id: 'ia',
    label: 'Com IA',
    description: 'Escreva o que quer; a sua IA monta.',
    icon: SparkleIcon,
    View: AiPath
  },
  {
    id: 'codigo',
    label: 'Com código',
    description: 'Três passos com o SDK em JavaScript.',
    icon: WrenchIcon,
    View: CodePath
  }
]

function PathCards({ active, onPick }: { active: PathId; onPick: (id: PathId) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="Como fazer" className="grid gap-2 sm:grid-cols-3">
      {PATHS.map(({ id, label, description, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          onClick={() => onPick(id)}
          className={`focus-ring flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition-colors sm:flex-col sm:gap-2 ${
            active === id ? 'border-brand bg-brand/15' : 'border-subtle bg-fg/5 hover:bg-fg/10'
          }`}
        >
          <Icon size={20} className={`shrink-0 ${active === id ? 'text-brand' : 'text-muted'}`} />
          <span className="min-w-0">
            <span className="block text-ds-sm font-semibold text-strong">{label}</span>
            <span className="block text-ds-xs text-muted">{description}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

/** Do bot recém-criado ao bot funcionando: onde ele fica e como ele funciona. */
export default function QuickStart({ bot }: { bot: Bot }): React.JSX.Element {
  const token = useMyBotsStore((s) => s.tokens[bot.id])
  const targets = useInstallTargets(bot.id)
  const [request, setRequest] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [path, setPath] = useState<PathId>('regras')
  const target = chosenTarget(targets.data, picked)
  // Com uma regra por salvar, não troca: o editor avisa.
  const goTo = (id: PathId): void => {
    if (id !== path && !blocked()) setPath(id)
  }
  const { View } = PATHS.find((p) => p.id === path) ?? PATHS[0]
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Onde ele vai ficar" hint="Escolha um servidor que você gerencia.">
        <ServerChooser bot={bot} targets={targets} target={target} onPick={setPicked} />
      </Panel>
      <Panel title="O que ele vai fazer" hint="Três jeitos de montar. Dá para trocar quando quiser.">
        <PathCards active={path} onPick={goTo} />
        <div className="min-w-0 border-t border-subtle pt-4">
          <View bot={bot} target={target} request={request} onRequest={setRequest} onPath={goTo} />
        </div>
      </Panel>
      {token && <TokenBox token={token} />}
    </div>
  )
}
