import { useState } from 'react'
import { TabBar, type TabBarItem } from '../../../../shared/ui/TabBar'
import { TOUCH_BUTTONS } from '../../lib/touchButtons'
import { usePluginEditorStore } from '../../store/pluginEditorStore'
import MyPluginsTab from './MyPluginsTab'
import OfficialPluginsList from './OfficialPluginsList'
import PluginEditor from './PluginEditor'
import ShowcaseTab from './ShowcaseTab'

const TABS: TabBarItem[] = [
  { id: 'meus', label: 'Meus plugins' },
  { id: 'vitrine', label: 'Vitrine' }
]
const PANEL_ID = 'plugins-painel'
const tabId = (id: string): string => `plugins-aba-${id}`

/** Configurações → Plugins: os que eu criei, a vitrine e o editor. */
export default function PluginsUserSection(): React.JSX.Element {
  const [tab, setTab] = useState('meus')
  const editing = usePluginEditorStore((s) => s.draft !== null)
  if (editing) {
    return (
      <div className={TOUCH_BUTTONS}>
        <PluginEditor />
      </div>
    )
  }
  return (
    <div className={`flex flex-col gap-6 ${TOUCH_BUTTONS}`}>
      <p className="text-ds-sm text-secondary md:pr-16">
        Plugins são painéis que abrem dentro de um canal: uma enquete, um placar, um joguinho. Qualquer pessoa pode
        criar o seu, com ou sem saber programar.
      </p>
      <OfficialPluginsList />
      <div>
        <TabBar tabs={TABS} active={tab} onSelect={setTab} panelId={PANEL_ID} tabId={tabId} label="Plugins" />
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(tab)} className="pt-5">
          {tab === 'vitrine' ? <ShowcaseTab /> : <MyPluginsTab />}
        </div>
      </div>
    </div>
  )
}
