import SectionHeader from '../../../shared/ui/SectionHeader'
import type { ForumSettings } from '../api/forum'
import { MAX_POST_TAGS, needsTag, toggleTag } from '../lib/forumRules'
import { TagToggle } from './TagChip'

/** Escolha das etiquetas de um post (até 5). */
function PostTagsField({
  settings,
  value,
  onChange
}: {
  settings: ForumSettings | undefined
  value: string[]
  onChange: (ids: string[]) => void
}): React.JSX.Element | null {
  if (!settings || settings.tags.length === 0) return null
  const full = value.length >= MAX_POST_TAGS
  return (
    <fieldset className="min-w-0">
      <SectionHeader as="legend" className="mb-2">
        Etiquetas {needsTag(settings) ? '(escolha pelo menos uma)' : `(até ${MAX_POST_TAGS})`}
      </SectionHeader>
      <div className="flex flex-wrap gap-1.5">
        {settings.tags.map((tag) => (
          <TagToggle
            key={tag.id}
            tag={tag}
            selected={value.includes(tag.id)}
            disabled={full && !value.includes(tag.id)}
            onToggle={() => onChange(toggleTag(value, tag.id))}
          />
        ))}
      </div>
    </fieldset>
  )
}

export default PostTagsField
