import { useState, type ComponentType } from 'react'
import { TabBar } from '../../../../shared/ui/TabBar'
import PersonalTokensSection from '../../../apitokens/components/PersonalTokensSection'
import { useBotsPageStore } from '../../store/botsPageStore'
import BotDirectory from '../directory/BotDirectory'
import BotDetail from './BotDetail'
import MyBotsTab from './MyBotsTab'

// Aba nova = uma linha aqui.
const TABS: { id: string; label: string; View: ComponentType }[] = [
  { id: 'meus', label: 'Meus bots', View: MyBotsTab },
  { id: 'vitrine', label: 'Vitrine', View: BotDirectory },
  { id: 'tokens', label: 'Tokens pessoais', View: PersonalTokensSection }
]
const PANEL_ID = 'bots-painel'
const tabId = (id: string): string => `bots-aba-${id}`

/** Configurações → Bots e API: os que eu criei, a vitrine e a ficha de cada um. */
export default function BotsSection(): React.JSX.Element {
  const [tab, setTab] = useState(TABS[0].id)
  const botId = useBotsPageStore((s) => s.botId)
  if (botId) return <BotDetail key={botId} botId={botId} />
  const { View } = TABS.find((t) => t.id === tab) ?? TABS[0]
  return (
    <div className="flex flex-col gap-5">
      <p className="text-ds-sm text-secondary">
        Bots são ajudantes que ficam no seu servidor: dão boas-vindas, respondem comandos, sorteiam, avisam. Qualquer
        pessoa pode criar o seu, com ou sem saber programar.
      </p>
      <div>
        <TabBar tabs={TABS} active={tab} onSelect={setTab} panelId={PANEL_ID} tabId={tabId} label="Bots e API" />
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(tab)} className="pt-5">
          <View />
        </div>
      </div>
    </div>
  )
}
