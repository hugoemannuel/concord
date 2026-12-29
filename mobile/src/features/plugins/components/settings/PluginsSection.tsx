// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/settings/PluginsUserSection.tsx): sem o editor.
import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { TabStrip } from '../../../team/components/kit/TabStrip'
import { MyPluginsTab } from './MyPluginsTab'
import { ShowcaseTab } from './ShowcaseTab'

const TABS = [
  { id: 'meus', label: 'Meus plugins' },
  { id: 'vitrine', label: 'Vitrine' }
] as const

type TabId = (typeof TABS)[number]['id']

/** Configurações, Plugins: os que eu criei e a vitrine. */
export function PluginsSection() {
  const [tab, setTab] = useState<TabId>('meus')
  return (
    <>
      <Text style={styles.intro}>
        Plugins são painéis que abrem dentro de um canal: uma enquete, um placar, um joguinho. Qualquer pessoa pode criar o seu, com ou sem saber programar.
      </Text>
      <TabStrip bleed label="Plugins" tabs={TABS} active={tab} onSelect={setTab} />
      {tab === 'vitrine' ? <ShowcaseTab /> : <MyPluginsTab />}
    </>
  )
}

const styles = StyleSheet.create({ intro: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 } })
