import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import type { BotRule, Trigger } from '../../api/rules'
import type { BotPlace } from '../../hooks/useBotPlace'
import { exportText } from '../../lib/aiAnswer'
import { copyOf, MAX_RULES } from '../../lib/draft'
import { orphanButtons } from '../../lib/phrase'
import { TEMPLATES, type RuleTemplate } from '../../lib/templates'
import { StepTitle } from '../form/Part'
import { NeedsNotice } from '../NeedsNotice'
import { Notice } from '../Notice'
import { ChoiceList } from './ChoiceList'
import { RuleRow, type RuleRowAction } from './RuleRow'
import { TemplateSetup } from './TemplateSetup'

/** Botões que ainda não fazem nada: um toque abre a regra deles. */
function Orphans({ rules, onHandle }: { rules: BotRule[]; onHandle: (trigger: Trigger) => void }) {
  return (
    <>
      {orphanButtons(rules).map((b) => (
        <Notice key={b.custom_id} text={`O botão “${b.label || b.emoji}” ainda não faz nada.`} action={{ title: 'Escolher o que ele faz', onPress: () => onHandle({ type: 'button', custom_id: b.custom_id }) }} />
      ))}
    </>
  )
}

export interface RuleListActions {
  onNew: (trigger: Trigger | null) => void
  onEdit: (rule: BotRule) => void
  onImport: () => void
  onToggle: (rule: BotRule) => void
  onDelete: (rule: BotRule) => Promise<void>
  onUseTemplate: (template: RuleTemplate, rules: BotRule[]) => Promise<void>
}

type TemplatesProps = { rules: BotRule[]; place: BotPlace } & Pick<RuleListActions, 'onEdit' | 'onUseTemplate'>

/** Os modelos prontos; tocar num deles abre a folha para escolher o canal ou o cargo. */
function Templates({ rules, place: { places }, onEdit, onUseTemplate }: TemplatesProps) {
  const [template, setTemplate] = useState<RuleTemplate | null>(null)
  const close = (): void => setTemplate(null)
  return (
    <View style={styles.templates}>
      <StepTitle>{rules.length ? 'Ou use um modelo pronto' : 'Comece por um modelo pronto'}</StepTitle>
      <ChoiceList label="Modelos prontos" options={TEMPLATES.map((t) => ({ id: t.id, title: t.title, hint: t.description }))} onPick={(id) => setTemplate(TEMPLATES.find((t) => t.id === id) ?? null)} />
      {template ? (
        <TemplateSetup
          key={`${template.id}:${places?.serverId}`}
          template={template}
          rules={rules}
          places={places}
          onUse={async (built) => {
            await onUseTemplate(template, built)
            close()
          }}
          onEdit={(rule) => {
            close()
            onEdit(rule)
          }}
          onClose={close}
        />
      ) : null}
    </View>
  )
}

/** As regras do bot em frases, os modelos e o que falta para funcionar. */
export function RuleList({ rules, place, busy, onNew, onEdit, onImport, onToggle, onDelete, onUseTemplate }: { rules: BotRule[]; place: BotPlace; busy: boolean } & RuleListActions) {
  const [deleting, setDeleting] = useState<BotRule | null>(null)
  const full = rules.length >= MAX_RULES
  const act: Record<RuleRowAction, (rule: BotRule) => void> = { edit: onEdit, duplicate: (r) => onEdit(copyOf(r)), delete: setDeleting }
  return (
    <>
      {rules.length > 0 ? (
        <View accessibilityLabel="Regras do bot" style={styles.rules}>
          {rules.map((r) => (
            <RuleRow key={r.id} rule={r} rules={rules} places={place.places} busy={busy} onToggle={() => onToggle(r)} onAction={(action) => act[action](r)} />
          ))}
        </View>
      ) : null}
      <Orphans rules={rules} onHandle={onNew} />
      <NeedsNotice rules={rules} place={place} />
      <View style={styles.rules}>
        <Button title="Nova regra" disabled={full} onPress={() => onNew(null)} />
        <Button title="Colar da IA" variant="secondary" onPress={onImport} />
        {rules.length > 0 ? <Button title="Copiar as regras" variant="secondary" onPress={() => void copyText(exportText(rules), 'Copiado.')} /> : null}
      </View>
      {full ? <Text style={styles.full}>Este bot já tem {MAX_RULES} regras, que é o limite.</Text> : <Templates rules={rules} place={place} onEdit={onEdit} onUseTemplate={onUseTemplate} />}
      {deleting ? (
        <ConfirmSheet title="Apagar esta regra" confirmLabel="Apagar regra" onClose={() => setDeleting(null)} onConfirm={() => onDelete(deleting)}>
          O bot para de fazer isto na hora, e não dá para desfazer. Para só dar uma pausa, desligue a regra.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  rules: { gap: spacing.sm },
  templates: { gap: spacing.md },
  full: { color: colors.textMuted, fontSize: fontSize.sm }
})
