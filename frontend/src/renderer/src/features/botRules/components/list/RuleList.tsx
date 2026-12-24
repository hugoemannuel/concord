import { useState } from 'react'
import { copyText } from '../../../../shared/lib/clipboard'
import Button from '../../../../shared/ui/Button'
import { CopyIcon, PlusIcon, SparkleIcon } from '../../../../shared/ui/icons'
import ConfirmModal from '../../../friends/components/ConfirmModal'
import type { BotRule, Trigger } from '../../api/rules'
import type { BotPlace } from '../../hooks/useBotPlace'
import { exportText } from '../../lib/aiAnswer'
import { MAX_RULES } from '../../lib/draft'
import { orphanButtons } from '../../lib/phrase'
import { TEMPLATES, type RuleTemplate } from '../../lib/templates'
import NeedsNotice from '../NeedsNotice'
import ChoiceGrid from './ChoiceGrid'
import RuleRow from './RuleRow'
import TemplateSetup from './TemplateSetup'

/** Botões que ainda não fazem nada: um toque abre a regra deles. */
function Orphans({ rules, onHandle }: { rules: BotRule[]; onHandle: (trigger: Trigger) => void }): React.JSX.Element | null {
  const orphans = orphanButtons(rules)
  if (orphans.length === 0) return null
  return (
    <ul className="flex flex-col gap-2">
      {orphans.map((b) => (
        <li key={b.custom_id} className="flex flex-col gap-2 rounded-lg bg-warning/10 p-3 text-ds-sm sm:flex-row sm:items-center">
          <span className="min-w-0 flex-1 break-words text-normal">O botão “{b.label || b.emoji}” ainda não faz nada.</span>
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 self-start max-sm:min-h-10 sm:self-center"
            onClick={() => onHandle({ type: 'button', custom_id: b.custom_id })}
          >
            Escolher o que ele faz
          </Button>
        </li>
      ))}
    </ul>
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

/** As regras do bot em frases, os modelos e o que falta para funcionar. */
export default function RuleList({
  rules,
  place,
  busy,
  onNew,
  onEdit,
  onImport,
  onToggle,
  onDelete,
  onUseTemplate
}: { rules: BotRule[]; place: BotPlace; busy: boolean } & RuleListActions): React.JSX.Element {
  const [template, setTemplate] = useState<RuleTemplate | null>(null)
  const [deleting, setDeleting] = useState<BotRule | null>(null)
  const { places } = place
  const full = rules.length >= MAX_RULES
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {rules.length > 0 && (
        <ul aria-label="Regras do bot" className="flex flex-col gap-2">
          {rules.map((r) => (
            <RuleRow
              key={r.id}
              rule={r}
              rules={rules}
              places={places}
              busy={busy}
              onToggle={() => onToggle(r)}
              onAction={(action) => {
                if (action === 'edit') onEdit(r)
                if (action === 'duplicate') onEdit(copyOf(r))
                if (action === 'delete') setDeleting(r)
              }}
            />
          ))}
        </ul>
      )}
      <Orphans rules={rules} onHandle={onNew} />
      <NeedsNotice rules={rules} place={place} />
      <div className="flex flex-wrap gap-2">
        <Button icon={PlusIcon} disabled={full} onClick={() => onNew(null)}>
          Nova regra
        </Button>
        <Button variant="secondary" icon={SparkleIcon} onClick={onImport}>
          Colar da IA
        </Button>
        {rules.length > 0 && (
          <Button variant="ghost" icon={CopyIcon} onClick={() => void copyText(exportText(rules))}>
            Copiar as regras
          </Button>
        )}
      </div>
      {full && <p className="text-ds-sm text-muted">Este bot já tem {MAX_RULES} regras, que é o limite.</p>}
      {!full && (
        <section aria-label="Modelos prontos" className="flex min-w-0 flex-col gap-3">
          <h3 className="text-ds-sm font-semibold text-strong">{rules.length ? 'Ou use um modelo pronto' : 'Comece por um modelo pronto'}</h3>
          {template ? (
            <TemplateSetup
              key={`${template.id}:${places?.serverId}`}
              template={template}
              rules={rules}
              places={places}
              onUse={async (built) => {
                await onUseTemplate(template, built)
                setTemplate(null)
              }}
              onEdit={onEdit}
              onClose={() => setTemplate(null)}
            />
          ) : (
            <ChoiceGrid
              label="Modelos prontos"
              options={TEMPLATES.map((t) => ({ id: t.id, title: t.title, hint: t.description }))}
              onPick={(id) => setTemplate(TEMPLATES.find((t) => t.id === id) ?? null)}
            />
          )}
        </section>
      )}
      <ConfirmModal
        open={deleting !== null}
        title="Apagar esta regra"
        confirmLabel="Apagar regra"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await onDelete(deleting)
        }}
      >
        O bot para de fazer isto na hora, e não dá para desfazer. Para só dar uma pausa, desligue a regra.
      </ConfirmModal>
    </div>
  )
}

/** Uma cópia para mudar. Comando e botão são um por regra: a pessoa escolhe outro. */
function copyOf(rule: BotRule): BotRule {
  const trigger = { ...rule.trigger }
  if (trigger.type === 'command') trigger.name = ''
  if (trigger.type === 'button') trigger.custom_id = ''
  return { ...rule, id: undefined, status: null, name: '', trigger }
}
