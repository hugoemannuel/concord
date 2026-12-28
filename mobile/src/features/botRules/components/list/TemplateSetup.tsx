import { useMemo, useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useBusy } from '../../../bots/hooks/useBusy'
import type { BotRule } from '../../api/rules'
import { newRuleId } from '../../lib/draft'
import type { Places } from '../../lib/places'
import { defaultChoice, missingFor, type RuleTemplate } from '../../lib/templates'
import { PlaceSelect } from '../fields/PlaceSelect'
import { RulePhrase } from './RulePhrase'

interface TemplateSetupProps {
  template: RuleTemplate
  rules: BotRule[]
  places: Places | null
  onUse: (rules: BotRule[]) => Promise<void>
  /** Abrir a primeira regra no formulário antes de salvar. Só com modelo de uma regra. */
  onEdit: (rule: BotRule) => void
  onClose: () => void
}

/** O modelo antes de entrar: as frases dele e o canal ou cargo, já escolhidos. */
export function TemplateSetup({ template, rules, places, onUse, onEdit, onClose }: TemplateSetupProps) {
  const [choice, setChoice] = useState(() => defaultChoice(template, places))
  const { busy, run } = useBusy()
  const missing = missingFor(template, choice)
  // Os ids nascem uma vez por escolha: tentar de novo não duplica as regras.
  const built = useMemo(() => template.build(choice, rules).map((r) => ({ ...r, id: newRuleId() })), [template, choice, rules])
  return (
    <ModalSheet title={template.title} onClose={busy ? undefined : onClose}>
      {built.map((r, i) => (
        <RulePhrase key={i} rule={r} rules={built} places={places} />
      ))}
      {template.needs.includes('channel') ? <PlaceSelect label="Canal" kind="channel" options={places?.channels ?? []} value={choice.channelId} onChange={(channelId) => setChoice({ ...choice, channelId })} /> : null}
      {template.needs.includes('role') ? <PlaceSelect label="Cargo" kind="role" options={places?.roles ?? []} value={choice.roleId} onChange={(roleId) => setChoice({ ...choice, roleId })} /> : null}
      {missing ? <Text style={styles.missing}>{missing}</Text> : null}
      <Button title="Usar este modelo" loading={busy} disabled={Boolean(missing)} onPress={() => void run(() => onUse(built))} />
      {built.length === 1 ? <Button title="Mudar antes" variant="secondary" disabled={busy || Boolean(missing)} onPress={() => onEdit({ ...built[0], id: undefined })} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ missing: { color: colors.textWarning, fontSize: fontSize.sm } })
