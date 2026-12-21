import { useEffect, useState } from 'react'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import Input from '../../../shared/ui/Input'
import Modal from '../../../shared/ui/Modal'
import SectionHeader from '../../../shared/ui/SectionHeader'
import Spinner from '../../../shared/ui/Spinner'
import Switch from '../../../shared/ui/Switch'
import { PlusIcon, SmileyIcon, TrashIcon } from '../../../shared/ui/icons'
import { showToast } from '../../../shared/store/toastStore'
import EmotePickerPopover from '../../chat/components/EmotePickerPopover'
import ReactionEmoji from '../../emojis/components/ReactionEmoji'
import { useServerStore } from '../../servers/store/serverStore'
import type { ForumSettings, PostSort } from '../api/forum'
import {
  GUIDELINES_MAX,
  MAX_TAGS,
  TAG_NAME_MAX,
  cleanTags,
  forumErrorText,
  type TagDraft
} from '../lib/forumRules'
import { useForumSettingsStore } from '../store/forumSettingsStore'
import { SORTS } from './ForumToolbar'

/** Uma etiqueta em edição: emoji (opcional), nome e apagar. */
function TagRow({
  tag,
  serverId,
  onChange,
  onRemove
}: {
  tag: TagDraft
  serverId: string
  onChange: (patch: Partial<TagDraft>) => void
  onRemove: () => void
}): React.JSX.Element {
  const [button, setButton] = useState<HTMLButtonElement | null>(null)
  const [picking, setPicking] = useState(false)
  const name = tag.name || 'nova etiqueta'
  return (
    <li className="flex items-center gap-2">
      <button
        ref={setButton}
        type="button"
        aria-label={tag.emoji ? `Trocar emoji de ${name}` : `Escolher emoji de ${name}`}
        aria-expanded={picking}
        onClick={() => setPicking((v) => !v)}
        className="focus-ring flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md border border-subtle bg-fg/5 text-ds-lg text-muted hover:border-normal"
      >
        {tag.emoji ? <ReactionEmoji emoji={tag.emoji} /> : <SmileyIcon />}
      </button>
      <Input
        value={tag.name}
        aria-label="Nome da etiqueta"
        placeholder="ex.: Dúvida"
        maxLength={TAG_NAME_MAX}
        onChange={(e) => onChange({ name: e.target.value })}
      />
      {tag.emoji && (
        <Button type="button" size="sm" variant="ghost" className="shrink-0" onClick={() => onChange({ emoji: '' })}>
          Sem emoji
        </Button>
      )}
      <IconButton icon={TrashIcon} label={`Remover ${name}`} variant="danger" onClick={onRemove} />
      {picking && button && (
        <EmotePickerPopover
          anchor={button}
          destination={{ serverId }}
          onSelect={(emoji) => onChange({ emoji })}
          onClose={() => setPicking(false)}
        />
      )}
    </li>
  )
}

function TagsEditor({
  tags,
  serverId,
  onChange
}: {
  tags: TagDraft[]
  serverId: string
  onChange: (tags: TagDraft[]) => void
}): React.JSX.Element {
  const patch = (key: string, next: Partial<TagDraft>): void =>
    onChange(tags.map((tag) => (tag.key === key ? { ...tag, ...next } : tag)))
  return (
    <section>
      <SectionHeader className="mb-2">
        Etiquetas ({tags.length}/{MAX_TAGS})
      </SectionHeader>
      {tags.length === 0 && (
        <p className="mb-2 text-ds-sm text-muted">Etiquetas ajudam a separar e filtrar os posts.</p>
      )}
      <ul className="flex flex-col gap-2">
        {tags.map((tag) => (
          <TagRow
            key={tag.key}
            tag={tag}
            serverId={serverId}
            onChange={(next) => patch(tag.key, next)}
            onRemove={() => onChange(tags.filter((other) => other.key !== tag.key))}
          />
        ))}
      </ul>
      <Button
        type="button"
        variant="ghost"
        icon={PlusIcon}
        className="mt-2"
        disabled={tags.length >= MAX_TAGS}
        onClick={() => onChange([...tags, { key: crypto.randomUUID(), name: '', emoji: '' }])}
      >
        Adicionar etiqueta
      </Button>
    </section>
  )
}

function SettingsForm({
  settings,
  serverId,
  onClose
}: {
  settings: ForumSettings
  serverId: string
  onClose: () => void
}): React.JSX.Element {
  const [guidelines, setGuidelines] = useState(settings.guidelines)
  const [sort, setSort] = useState<PostSort>(settings.default_sort)
  const [requireTag, setRequireTag] = useState(settings.require_tag)
  const [tags, setTags] = useState<TagDraft[]>(() => settings.tags.map((tag) => ({ ...tag, key: tag.id })))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const cleaned = cleanTags(tags)
    if (!cleaned.ok) return setError(cleaned.error)
    setSaving(true)
    setError(null)
    try {
      await useForumSettingsStore.getState().save(settings.channel_id, {
        guidelines,
        default_sort: sort,
        require_tag: requireTag,
        tags: cleaned.tags
      })
      onClose()
      showToast.success('Ajustes do fórum salvos.')
    } catch (err) {
      setError(forumErrorText(err, 'Não foi possível salvar os ajustes.'))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5 overflow-y-auto p-0.5">
      <div>
        <label htmlFor="forum-guidelines" className="mb-1 block text-ds-sm font-medium text-muted">
          Diretrizes
        </label>
        <textarea
          id="forum-guidelines"
          value={guidelines}
          rows={4}
          maxLength={GUIDELINES_MAX}
          placeholder="O que vale postar aqui e o que incluir no post."
          onChange={(e) => setGuidelines(e.target.value)}
          className="focus-ring w-full resize-y rounded-md border border-subtle bg-input px-3 py-2 text-ds-md text-strong placeholder:text-faint"
        />
        <p className="text-right text-ds-xs text-muted">
          {guidelines.length}/{GUIDELINES_MAX}
        </p>
      </div>
      <div>
        <label htmlFor="forum-sort" className="mb-1 block text-ds-sm font-medium text-muted">
          Ordem padrão dos posts
        </label>
        <select
          id="forum-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as PostSort)}
          className="focus-ring min-h-10 w-full rounded-md border border-subtle bg-secondary px-3 text-ds-md text-normal"
        >
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <TagsEditor tags={tags} serverId={serverId} onChange={setTags} />
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-ds-md font-medium text-strong">Etiqueta obrigatória</p>
          <p className="text-ds-sm text-muted">Todo post novo precisa de pelo menos uma etiqueta.</p>
        </div>
        <Switch checked={requireTag} label="Etiqueta obrigatória" onChange={setRequireTag} />
      </div>
      {error && (
        <p role="alert" className="text-ds-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

/** Ajustes do fórum (quem gerencia o canal): aberto pelo menu do canal ou pela tela dele. */
function ForumSettingsModal(): React.JSX.Element | null {
  const channelId = useForumSettingsStore((s) => s.editing)
  const settings = useForumSettingsStore((s) => (s.editing ? s.byForum[s.editing] : undefined))
  const edit = useForumSettingsStore((s) => s.edit)
  const channel = useServerStore((s) => s.channels.find((c) => c.id === channelId))

  useEffect(() => {
    if (!channelId) return
    useForumSettingsStore
      .getState()
      .load(channelId)
      .catch((err: unknown) => {
        showToast.error(forumErrorText(err, 'Não foi possível abrir os ajustes do fórum.'))
        edit(null)
      })
  }, [channelId, edit])

  if (!channel) return null
  const close = (): void => edit(null)
  return (
    <Modal open wide title={`Ajustes de ${channel.name}`} onClose={close}>
      {settings ? (
        <SettingsForm key={settings.channel_id} settings={settings} serverId={channel.server_id} onClose={close} />
      ) : (
        <div className="flex justify-center py-10 text-muted">
          <Spinner />
        </div>
      )}
    </Modal>
  )
}

export default ForumSettingsModal
