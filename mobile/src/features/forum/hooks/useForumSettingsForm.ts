import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { saveForumSettings, type ForumSettings, type ForumSort } from '../api/forum'
import { forumErrorMessage } from '../lib/forumErrors'
import { cleanTags, type TagDraft } from '../lib/forumTags'

let nextKey = 0

interface SettingsFormInput {
  /** Os de agora: mudam se outra pessoa salvar com o formulário aberto. */
  settings: ForumSettings
  onSaved: () => void
}

/** Os ajustes do fórum em edição: diretrizes, ordem padrão, etiquetas e se são obrigatórias. */
export function useForumSettingsForm({ settings, onSaved }: SettingsFormInput) {
  const [base] = useState(settings)
  const [guidelines, setGuidelines] = useState(settings.guidelines)
  const [sort, setSort] = useState<ForumSort>(settings.default_sort)
  const [requireTag, setRequireTag] = useState(settings.require_tag)
  const [tags, setTags] = useState<TagDraft[]>(() => settings.tags.map((tag) => ({ ...tag, key: tag.id })))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (): Promise<void> => {
    const cleaned = cleanTags(tags)
    if (!cleaned.ok) return setError(cleaned.error)
    setSaving(true)
    setError(null)
    try {
      await saveForumSettings(settings.channel_id, { guidelines, default_sort: sort, require_tag: requireTag, tags: cleaned.tags })
      showToast('Ajustes do fórum salvos.')
      onSaved()
    } catch (err) {
      setError(forumErrorMessage(err, 'Não foi possível salvar os ajustes.'))
      setSaving(false)
    }
  }

  return {
    guidelines,
    setGuidelines,
    sort,
    setSort,
    requireTag,
    setRequireTag,
    tags,
    addTag: () => setTags((list) => [...list, { key: `nova-${nextKey++}`, name: '', emoji: '' }]),
    changeTag: (key: string, patch: Partial<TagDraft>) => setTags((list) => list.map((tag) => (tag.key === key ? { ...tag, ...patch } : tag))),
    removeTag: (key: string) => setTags((list) => list.filter((tag) => tag.key !== key)),
    saving,
    error,
    // O meu próprio salvar também muda os ajustes, um instante antes de fechar.
    outdated: !saving && JSON.stringify(base) !== JSON.stringify(settings),
    save
  }
}
