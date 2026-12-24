import Avatar from '../../../shared/ui/Avatar'
import { SalinhaMarkIcon } from '../../../shared/ui/icons'
import SuggestionList from '../../../shared/ui/SuggestionList'
import MaestroAvatar from '../../music/components/MaestroAvatar'
import { MAESTRO_GROUP, startsGroup, type CommandGroup, type MenuCommand } from '../lib/commandMenu'

function GroupIcon({ group, bot }: { group: CommandGroup; bot: boolean }): React.JSX.Element {
  if (bot) return <Avatar name={group.name} avatarUrl={group.avatarUrl} size={20} />
  return group.id === MAESTRO_GROUP.id ? (
    <MaestroAvatar size={20} />
  ) : (
    <SalinhaMarkIcon size={20} className="shrink-0 text-brand" />
  )
}

/** Comandos ao digitar "/", agrupados por bot com a foto dele. Mouse e setas mudam o destaque. */
export default function CommandMenu({
  listId,
  items,
  highlight,
  onPick,
  onHighlight
}: {
  listId: string
  items: MenuCommand[]
  highlight: number
  onPick: (command: MenuCommand) => void
  onHighlight: (index: number) => void
}): React.JSX.Element {
  return (
    <SuggestionList
      id={listId}
      label="Comandos"
      items={items}
      highlight={highlight}
      itemKey={(c) => c.key}
      onPick={onPick}
      onHighlight={onHighlight}
      header={(c, i) =>
        startsGroup(items, i) && (
          <span className="flex min-w-0 items-center gap-2 px-3 pb-1 pt-2 text-ds-xs font-semibold text-muted">
            <GroupIcon group={c.group} bot={Boolean(c.bot)} />
            <span className="min-w-0 truncate">{c.group.name}</span>
          </span>
        )
      }
      className="absolute bottom-full left-0 right-0 z-10 mb-2 max-h-[min(50dvh,22rem)] overflow-y-auto overscroll-contain"
      itemClassName="flex-col gap-y-0 max-md:py-2 sm:flex-row sm:items-baseline"
    >
      {(c) => (
        <>
          {/* O nome do bot junto: dois bots podem ter o mesmo comando. */}
          <span className="sr-only">{c.group.name}: </span>
          <span className="min-w-0 max-w-full shrink-0 truncate font-semibold text-strong sm:max-w-[60%]">
            {c.usage}
          </span>
          <span className="min-w-0 max-w-full truncate text-ds-xs text-muted">
            {c.description || c.aliases.join(' · ')}
          </span>
        </>
      )}
    </SuggestionList>
  )
}
