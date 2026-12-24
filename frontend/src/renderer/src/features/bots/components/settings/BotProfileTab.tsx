import { useEffect, useId, useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import Input from '../../../../shared/ui/Input'
import { MAX_BIO, MAX_DISPLAY_NAME } from '../../../profile/lib/profileValidation'
import ProfileEditorLayout, { EditorField, UnsavedBar } from '../../../serverprofile/components/ProfileEditorLayout'
import BannerColorField from '../../../settings/components/profile/BannerColorField'
import { deleteBotImage, updateBot, uploadBotImage, type Bot } from '../../api/bots'
import { useSettingsStore } from '../../../settings/store/settingsStore'
import { useBusy } from '../../hooks/useBusy'
import { draftErrors, draftOf, isDirty, MAX_BOT_DESCRIPTION, saveDraft, type BotDraft } from '../../lib/botDraft'
import { useMyBotsStore } from '../../store/myBotsStore'
import ImageField from '../ImageField'
import BotPreview from './BotPreview'

const SAVE_API = { update: updateBot, upload: uploadBotImage, removeImage: deleteBotImage }

/** Texto longo com a contagem e o erro embaixo. */
function LongField({
  label,
  value,
  max,
  rows,
  placeholder,
  error,
  onChange
}: {
  label: string
  value: string
  max: number
  rows: number
  placeholder: string
  error?: string
  onChange: (value: string) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <>
      <textarea
        aria-label={label}
        aria-describedby={id}
        aria-invalid={error ? true : undefined}
        value={value}
        maxLength={max}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="glass-input resize-y"
      />
      <p id={id} className={`mt-1 text-ds-xs ${error ? 'text-danger' : 'text-muted'}`}>
        {error ?? `${Array.from(value).length} de ${max}`}
      </p>
    </>
  )
}

/** Com mudanças por salvar, sair da tela é travado, e a tentativa vira um aviso. */
function useUnsavedGuard(dirty: boolean): void {
  const blockedAt = useSettingsStore((s) => s.blockedAt)
  const [seen] = useState(blockedAt)
  useEffect(() => {
    useSettingsStore.getState().setDirty(dirty)
    return () => useSettingsStore.getState().setDirty(false)
  }, [dirty])
  useEffect(() => {
    if (blockedAt !== seen) showToast.error('Salve ou redefina as mudanças antes de sair.')
  }, [blockedAt, seen])
}

/** O que os outros veem do bot, com a prévia do cartão ao lado. */
export default function BotProfileTab({ bot }: { bot: Bot }): React.JSX.Element {
  const [draft, setDraft] = useState(() => draftOf(bot))
  const { busy, run } = useBusy()
  const errors = draftErrors(draft)
  const dirty = isDirty(bot, draft)
  useUnsavedGuard(dirty)
  const change = (patch: Partial<BotDraft>): void => setDraft((d) => ({ ...d, ...patch }))

  const save = (): void =>
    void run(async () => {
      const saved = await saveDraft(bot, draft, SAVE_API, useMyBotsStore.getState().replace)
      setDraft(draftOf(saved))
      showToast.success('Perfil do bot salvo.')
    })

  return (
    <ProfileEditorLayout
      previewLabel="Como os outros veem"
      preview={<BotPreview bot={bot} draft={draft} />}
      bar={
        dirty && (
          <UnsavedBar
            saving={busy}
            canSave={Object.keys(errors).length === 0}
            onReset={() => setDraft(draftOf(bot))}
            onSave={save}
          />
        )
      }
    >
      <EditorField title="Nome">
        <Input
          aria-label="Nome do bot"
          value={draft.name}
          maxLength={MAX_DISPLAY_NAME}
          error={errors.name}
          onChange={(e) => change({ name: e.target.value })}
        />
        {errors.name && <p className="mt-1 text-ds-xs text-danger">{errors.name}</p>}
      </EditorField>
      <EditorField title="Foto" hint="PNG, JPG, WebP ou GIF, até 10 MB.">
        <ImageField
          kind="avatar"
          label="Foto"
          saved={bot.avatar_url}
          value={draft.avatar}
          onChange={(avatar) => change({ avatar })}
        />
      </EditorField>
      <EditorField title="Banner" hint="A faixa no topo do cartão.">
        <ImageField
          kind="banner"
          label="Banner"
          saved={bot.banner_url}
          value={draft.banner}
          onChange={(banner) => change({ banner })}
        />
      </EditorField>
      <EditorField title="Cor">
        <BannerColorField value={draft.accent_color} onChange={(accent_color) => change({ accent_color })} />
      </EditorField>
      <EditorField title="Sobre" hint="Aparece no cartão de perfil dele.">
        <LongField
          label="Sobre"
          value={draft.bio}
          max={MAX_BIO}
          rows={3}
          placeholder="ex.: Cuido da porta. Escreva /regras para ver as regras."
          error={errors.bio}
          onChange={(bio) => change({ bio })}
        />
      </EditorField>
      <EditorField title="Descrição" hint="Quem for adicionar o bot lê isto antes, na vitrine e no link.">
        <LongField
          label="Descrição"
          value={draft.description}
          max={MAX_BOT_DESCRIPTION}
          rows={3}
          placeholder="ex.: Dá boas-vindas, sorteia prêmios e lembra dos aniversários."
          error={errors.description}
          onChange={(description) => change({ description })}
        />
      </EditorField>
    </ProfileEditorLayout>
  )
}
