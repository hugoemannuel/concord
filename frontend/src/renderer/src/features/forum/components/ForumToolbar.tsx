import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import {
  GearIcon,
  LayoutGridIcon,
  ListIcon,
  PlusIcon,
  SearchIcon
} from '../../../shared/ui/icons'
import type { PostSort } from '../api/forum'
import type { ForumControls } from '../hooks/useForum'
import { useForumLayoutStore } from '../store/forumLayoutStore'
import { TagToggle } from './TagChip'

export const SORTS: { value: PostSort; label: string }[] = [
  { value: 'activity', label: 'Atividade recente' },
  { value: 'created', label: 'Data de criação' }
]

function LayoutToggle(): React.JSX.Element {
  const layout = useForumLayoutStore((s) => s.layout)
  const setLayout = useForumLayoutStore((s) => s.setLayout)
  const gallery = layout === 'gallery'
  return (
    <IconButton
      icon={gallery ? ListIcon : LayoutGridIcon}
      label={gallery ? 'Ver em lista' : 'Ver em galeria'}
      onClick={() => setLayout(gallery ? 'list' : 'gallery')}
    />
  )
}

function SearchField({
  value,
  onChange
}: {
  value: string
  onChange: (text: string) => void
}): React.JSX.Element {
  return (
    <div className="relative min-w-0 flex-1">
      <SearchIcon
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar por título"
        aria-label="Buscar posts por título"
        maxLength={100}
        className="focus-ring min-h-10 w-full rounded-md border border-subtle bg-input py-2 pl-9 pr-3 text-ds-md text-strong placeholder:text-faint"
      />
    </div>
  )
}

/** Busca, ordem, visão, "Novo post" e o filtro por etiqueta. */
function ForumToolbar({
  controls,
  canPost,
  canManage,
  onNewPost,
  onSettings
}: {
  controls: ForumControls
  canPost: boolean
  canManage: boolean
  onNewPost: () => void
  onSettings: () => void
}): React.JSX.Element {
  const { settings, filter, search, setSearch, setSort, setTag } = controls
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <SearchField value={search} onChange={setSearch} />
        {canPost && (
          <Button icon={PlusIcon} onClick={onNewPost} className="shrink-0">
            Novo post
          </Button>
        )}
      </div>
      <div className="flex items-center gap-1">
        <select
          value={filter.sort}
          aria-label="Ordenar por"
          onChange={(e) => setSort(e.target.value as PostSort)}
          className="focus-ring min-h-10 min-w-0 rounded-md border border-subtle bg-secondary px-2 text-ds-sm text-normal sm:min-h-8"
        >
          {SORTS.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center">
          <LayoutToggle />
          {canManage && <IconButton icon={GearIcon} label="Ajustes do fórum" onClick={onSettings} />}
        </div>
      </div>
      {settings && settings.tags.length > 0 && (
        <div role="group" aria-label="Filtrar por etiqueta" className="flex gap-1.5 overflow-x-auto p-0.5 pb-1">
          {settings.tags.map((tag) => (
            <TagToggle
              key={tag.id}
              tag={tag}
              selected={filter.tag === tag.id}
              onToggle={() => setTag(filter.tag === tag.id ? '' : tag.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ForumToolbar
