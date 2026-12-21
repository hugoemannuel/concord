import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import Switch from '../../../shared/ui/Switch'
import LoadFailed from '../../invitelinks/components/LoadFailed'
import ProfileEditorLayout, { EditorField, EditorLoading, UnsavedBar } from '../../serverprofile/components/ProfileEditorLayout'
import type { Server } from '../../servers/api/servers'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { Perm } from '../../servers/lib/permissions'
import { useServerStore } from '../../servers/store/serverStore'
import { useWelcomeConfig } from '../hooks/useWelcomeConfig'
import type { RoleProblem } from '../api/boasVindas'
import { pickChannels } from '../lib/channels'
import { draftProblem, mustAskAgain, offerableRoles, toDraft, type WelcomeDraft } from '../lib/draft'
import { LIMITS } from '../lib/limits'
import ChipSelect from './ChipSelect'
import QuestionsEditor, { type RoleChoices } from './QuestionsEditor'
import RulesEditor from './RulesEditor'
import WelcomePreview from './WelcomePreview'

const SWITCH_LABEL = 'Ligar as boas-vindas'

function EnabledField({ enabled, onChange }: { enabled: boolean; onChange: (on: boolean) => void }): React.JSX.Element {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-ds-md font-semibold text-strong">{SWITCH_LABEL}</h3>
        <p className="text-ds-sm text-secondary">
          Quem entrar daqui para a frente passa por esta apresentação. Quem já está no servidor não vê nada e não perde acesso.
        </p>
      </div>
      <Switch checked={enabled} label={SWITCH_LABEL} onChange={onChange} />
    </div>
  )
}

/** As regras mudaram: quem já aceitou precisa aceitar de novo? */
function AskAgainModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (askAgain: boolean) => void }): React.JSX.Element {
  return (
    <Modal open={open} title="Pedir novo aceite das regras?" onClose={onClose}>
      <div className="flex flex-col gap-3 text-ds-sm leading-relaxed text-secondary">
        <p>As regras mudaram. Você pode pedir que quem já passou pelas boas-vindas aceite de novo.</p>
        <p>Até aceitar, a pessoa só lê: não escreve, não reage e, se estiver em call, sai dela. Quem já era membro antes não é afetado.</p>
      </div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={() => onSave(false)}>
          Só salvar
        </Button>
        <Button onClick={() => onSave(true)}>Salvar e pedir aceite</Button>
      </div>
    </Modal>
  )
}

/** Cargos que pararam de ser dados e que eu posso assumir: salvar de novo resolve. */
function StoppedRoles({ roles, saving, onSave }: { roles: RoleChoices; saving: boolean; onSave: () => void }): React.JSX.Element | null {
  const names = roles.offerable.filter((r) => roles.problems[r.id] === 'hierarchy').map((r) => r.name)
  if (names.length === 0) return null
  return (
    <div role="status" className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-ds-sm text-normal">
      <p>
        As respostas pararam de dar {names.length > 1 ? 'os cargos' : 'o cargo'} <b className="text-strong">{names.join(', ')}</b>, porque quem
        configurou não pode mais dar. Você pode.
      </p>
      <Button type="button" variant="secondary" className="self-start" loading={saving} onClick={onSave}>
        Voltar a dar
      </Button>
    </div>
  )
}

function useRoleChoices(problems: Record<string, RoleProblem>): RoleChoices {
  const roles = useServerStore((s) => s.roles)
  const channels = useServerStore((s) => s.channels)
  const access = useServerAccess()
  const canGive = access.can(Perm.MANAGE_ROLES)
  return {
    all: roles,
    offerable: canGive ? offerableRoles(roles, { channels, canGive: access.canManage }) : [],
    problems
  }
}

function Fields({
  draft,
  roles,
  onChange
}: {
  draft: WelcomeDraft
  roles: RoleChoices
  onChange: (patch: Partial<WelcomeDraft>) => void
}): React.JSX.Element {
  const channels = useServerStore((s) => s.channels)
  return (
    <>
      <EnabledField enabled={draft.enabled} onChange={(enabled) => onChange({ enabled })} />
      <EditorField title="Mensagem de boas-vindas" hint="A primeira coisa que a pessoa lê. Pode ficar vazia.">
        <textarea
          value={draft.message}
          rows={4}
          maxLength={LIMITS.message}
          aria-label="Mensagem de boas-vindas"
          placeholder="Conte do que é o servidor e o que a pessoa encontra aqui."
          onChange={(e) => onChange({ message: e.target.value })}
          className="glass-input resize-y"
        />
        <p className="mt-1 text-right text-ds-xs tabular-nums text-muted">
          {draft.message.length} de {LIMITS.message}
        </p>
      </EditorField>
      <EditorField title="Canais sugeridos" hint="Aparecem no fim, como atalho. Cada pessoa vê só os canais a que tem acesso. Até 5.">
        <ChipSelect
          label="Canais sugeridos"
          placeholder="Escolher um canal"
          chosen={pickChannels(channels, draft.channel_ids)}
          options={channels}
          max={LIMITS.channels}
          onAdd={(id) => onChange({ channel_ids: [...draft.channel_ids, id] })}
          onRemove={(id) => onChange({ channel_ids: draft.channel_ids.filter((c) => c !== id) })}
        />
      </EditorField>
      <EditorField title="Regras" hint="Enquanto não aceitar, a pessoa vê o servidor, mas não escreve, não reage e não entra em call.">
        <RulesEditor rules={draft.rules} onChange={(rules) => onChange({ rules })} />
      </EditorField>
      <EditorField
        title="Perguntas"
        hint="Cada resposta pode dar cargos. Só entram cargos que você pode dar e que não têm permissão de moderação ou administração."
      >
        <QuestionsEditor questions={draft.questions} roles={roles} onChange={(questions) => onChange({ questions })} />
      </EditorField>
    </>
  )
}

function WelcomeForm({ server }: { server: Server }): React.JSX.Element {
  const form = useWelcomeConfig(server.id)
  const channels = useServerStore((s) => s.channels)
  const [asking, setAsking] = useState(false)
  const roles = useRoleChoices(form.saved?.role_problems ?? {})
  const { saved, draft } = form
  if (form.failed) return <LoadFailed text="Não foi possível carregar as boas-vindas." onRetry={form.reload} />
  if (!saved || !draft) return <EditorLoading />

  const problem = draftProblem(draft)
  const save = (): void => {
    if (mustAskAgain(toDraft(saved), draft)) setAsking(true)
    else void form.save(false)
  }
  return (
    <ProfileEditorLayout
      previewLabel="O que a pessoa vê"
      preview={<WelcomePreview serverName={server.name} draft={draft} channels={pickChannels(channels, draft.channel_ids)} />}
      bar={form.dirty && <SaveBar problem={problem} saving={form.saving} onReset={form.reset} onSave={save} />}
    >
      {!form.dirty && <StoppedRoles roles={roles} saving={form.saving} onSave={() => void form.save(false)} />}
      <Fields draft={draft} roles={roles} onChange={form.change} />
      <AskAgainModal
        open={asking}
        onClose={() => setAsking(false)}
        onSave={(askAgain) => {
          setAsking(false)
          void form.save(askAgain)
        }}
      />
    </ProfileEditorLayout>
  )
}

function SaveBar({
  problem,
  saving,
  onReset,
  onSave
}: {
  problem: string | null
  saving: boolean
  onReset: () => void
  onSave: () => void
}): React.JSX.Element {
  return (
    <>
      {problem && (
        <p role="status" className="mt-6 text-ds-sm text-danger">
          {problem}
        </p>
      )}
      <UnsavedBar saving={saving} canSave={!problem} onReset={onReset} onSave={onSave} />
    </>
  )
}

/** Configurações › Boas-vindas (Gerenciar servidor). */
export default function BoasVindasSection(): React.JSX.Element | null {
  const server = useServerStore((s) => s.currentServer)
  return server ? <WelcomeForm key={server.id} server={server} /> : null
}
