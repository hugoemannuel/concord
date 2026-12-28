import { Ionicons } from '@expo/vector-icons'
import { useState, type ComponentType } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { Bot } from '../../api/bots'
import { useInstallTargets } from '../../hooks/useInstallTargets'
import { chosenTarget } from '../../lib/installPlan'
import { useMyBotsStore } from '../../store/myBotsStore'
import { Panel } from '../Panel'
import { TokenBox } from '../TokenBox'
import { AiPath } from './AiPath'
import { CodePath } from './CodePath'
import type { PathId, PathProps } from './paths'
import { ServerChooser } from './ServerChooser'

/** Sem código: o editor de regras (features/botRules) abre numa tela só dele. */
function NoCodePath({ onRules }: PathProps) {
  return <Button title="Abrir as regras" onPress={onRules} />
}

interface Path {
  id: PathId
  label: string
  description: string
  icon: keyof typeof Ionicons.glyphMap
  View: ComponentType<PathProps>
}

const PATHS: Path[] = [
  { id: 'regras', label: 'Sem código', description: 'Monte regras: “quando alguém entrar, mande isto”.', icon: 'list-outline', View: NoCodePath },
  { id: 'ia', label: 'Com IA', description: 'Escreva o que quer; a sua IA monta.', icon: 'sparkles-outline', View: AiPath },
  { id: 'codigo', label: 'Com código', description: 'Três passos com o SDK em JavaScript.', icon: 'construct-outline', View: CodePath }
]

function PathCards({ active, onPick }: { active: PathId; onPick: (id: PathId) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Como fazer" style={styles.cards}>
      {PATHS.map(({ id, label, description, icon }) => {
        const on = active === id
        return (
          <Pressable key={id} accessibilityRole="radio" accessibilityLabel={label} accessibilityHint={description} accessibilityState={{ checked: on }} onPress={() => onPick(id)} style={[styles.card, on && styles.cardOn]}>
            <Ionicons name={icon} size={20} color={on ? colors.textBrand : colors.textMuted} />
            <View style={styles.texts}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.description}>{description}</Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

export interface QuickStartProps {
  bot: Bot
  /** Adicionar o bot a este servidor (a confirmação é outra tela). */
  onAdd: (serverId: string) => void
  /** Abrir as regras, com os canais e cargos deste servidor. */
  onRules: (serverId: string | null) => void
}

/** Do bot recém-criado ao bot funcionando: onde ele fica e como ele funciona. */
export function QuickStart({ bot, onAdd, onRules }: QuickStartProps) {
  const token = useMyBotsStore((s) => s.tokens[bot.id])
  const targets = useInstallTargets(bot.id)
  const [request, setRequest] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [path, setPath] = useState<PathId>('regras')
  const target = chosenTarget(targets.data, picked)
  const { View: PathView } = PATHS.find((p) => p.id === path) ?? PATHS[0]
  return (
    <>
      {token ? <TokenBox token={token} /> : null}
      <Panel title="Onde ele vai ficar" hint="Escolha um servidor que você gerencia.">
        <ServerChooser bot={bot} targets={targets} target={target} onPick={setPicked} onAdd={onAdd} />
      </Panel>
      <Panel title="O que ele vai fazer" hint="Três jeitos de montar. Dá para trocar quando quiser.">
        <PathCards active={path} onPick={setPath} />
        <PathView bot={bot} target={target} request={request} onRequest={setRequest} onPath={setPath} onRules={() => onRules(target?.id ?? null)} />
      </Panel>
    </>
  )
}

const styles = StyleSheet.create({
  cards: { gap: spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  cardOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  texts: { flex: 1, gap: 2 },
  label: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
