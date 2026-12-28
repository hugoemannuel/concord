import { useState } from 'react'
import type { ReportItem } from '../../reports/api/reports'
import Button from '../../../shared/ui/Button'
import { cleanProfile, sendNotice, suspendAccount, type ProfileItem, type RuleId } from '../api/moderacao'
import {
  DEADLINES,
  DEFAULT_REASON,
  DURATIONS,
  ITEM_IDS,
  ITEMS,
  MAX_REASON,
  MAX_TEXT,
  readyText,
  reportedItems,
  RULE_IDS,
  RULES,
  textAfterRule
} from '../lib/rules'
import { ActionForm, ChipsField, SelectField, TextAreaField } from './fields'

export interface ActionFormProps {
  report: ReportItem
  busy: boolean
  onCancel: () => void
  /** Roda a ação e mostra o resultado (o painel fecha o formulário se der certo). */
  run: (action: () => Promise<void>, done: string) => void
}

const toggled = <T,>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

function ItemsField({
  legend,
  items,
  onChange
}: {
  legend: string
  items: ProfileItem[]
  onChange: (items: ProfileItem[]) => void
}): React.JSX.Element {
  return (
    <ChipsField
      legend={legend}
      multiple
      options={ITEM_IDS.map((value) => ({ value, label: ITEMS[value] }))}
      selected={items}
      onToggle={(i) => onChange(toggled(items, i))}
    />
  )
}

export function NoticeForm({ report, busy, onCancel, run }: ActionFormProps): React.JSX.Element {
  const kind = report.target_type
  const serverName = report.evidence_snapshot.server?.name
  const [rule, setRule] = useState<RuleId>('violencia')
  const [text, setText] = useState(readyText('violencia', kind, serverName))
  const [items, setItems] = useState(() => reportedItems(report))
  const [days, setDays] = useState(3)
  const ready = readyText(rule, kind, serverName)
  return (
    <ActionForm
      title={kind === 'server' ? 'Avisar o dono do servidor' : 'Avisar a pessoa'}
      hint="Vai na DM do Salinha Bot. Quem denunciou não é revelado. No fim do prazo nada acontece sozinho: a denúncia volta para “Em aberto” e você decide."
      submit="Enviar aviso"
      busy={busy}
      disabled={!text.trim()}
      onCancel={onCancel}
      onSubmit={() =>
        run(() => sendNotice(report.id, { rule, items, days, text }), 'Aviso enviado. A denúncia foi para “Aguardando resposta”.')
      }
    >
      <SelectField
        label="Motivo (já traz uma mensagem pronta)"
        value={rule}
        options={RULE_IDS.map((value) => ({ value, label: RULES[value].label }))}
        onChange={(to) => {
          setText(textAfterRule(text, rule, to, kind, serverName))
          setRule(to)
        }}
      />
      {kind === 'profile' && <ItemsField legend="O que precisa mudar" items={items} onChange={setItems} />}
      <ChipsField legend="Prazo para responder" options={DEADLINES} selected={[days]} onToggle={setDays} />
      <TextAreaField
        label="Mensagem para a pessoa (pode editar)"
        value={text}
        max={MAX_TEXT}
        rows={5}
        placeholder="Escreva o que está errado e o que a pessoa precisa fazer"
        onChange={setText}
      />
      {ready && text !== ready && (
        <Button type="button" size="sm" variant="ghost" className="self-end" onClick={() => setText(ready)}>
          Voltar à mensagem pronta
        </Button>
      )}
    </ActionForm>
  )
}

export function CleanForm({ report, busy, onCancel, run }: ActionFormProps): React.JSX.Element {
  const [items, setItems] = useState(() => reportedItems(report))
  return (
    <ActionForm
      title="Remover do perfil"
      hint="A imagem volta à padrão e o texto fica vazio. A pessoa recebe uma DM dizendo o que saiu, e a prova continua guardada aqui."
      submit="Remover do perfil"
      danger
      busy={busy}
      disabled={items.length === 0}
      onCancel={onCancel}
      onSubmit={() => run(() => cleanProfile(report.id, items), 'Itens removidos do perfil.')}
    >
      <ItemsField legend="O que sai agora" items={items} onChange={setItems} />
    </ActionForm>
  )
}

export function SuspendForm({ report, busy, onCancel, run }: ActionFormProps): React.JSX.Element {
  const [days, setDays] = useState(7)
  const [reason, setReason] = useState(DEFAULT_REASON)
  return (
    <ActionForm
      title="Suspender a conta"
      hint="Ela sai de todos os aparelhos agora. Quando o prazo acaba, a conta volta sozinha."
      submit="Suspender"
      danger
      busy={busy}
      disabled={!reason.trim()}
      onCancel={onCancel}
      onSubmit={() => run(() => suspendAccount(report.id, days, reason), 'Conta suspensa.')}
    >
      <ChipsField legend="Por quanto tempo" options={DURATIONS} selected={[days]} onToggle={setDays} />
      <TextAreaField label="Motivo que a pessoa vai ler" value={reason} max={MAX_REASON} onChange={setReason} />
    </ActionForm>
  )
}
