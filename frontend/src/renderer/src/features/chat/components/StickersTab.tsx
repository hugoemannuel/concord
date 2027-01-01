import { errorMessage } from '../../../shared/lib/errorMessage'
import { useEffect, useMemo } from 'react'
import type { ServerSticker, StickerPack } from '../api/stickers'
import { APP_ORIGIN, filterPacks } from '../lib/stickerPacks'
import { useStickerStore } from '../store/stickerStore'
import { useStickerPackStore } from '../store/stickerPackStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { Perm } from '../../servers/lib/permissions'
import { showToast } from '../../../shared/store/toastStore'
import StickerItem, { StickerImage } from './StickerItem'
import { ClockIcon, PlusIcon, SalinhaMarkIcon } from '../../../shared/ui/icons'
import ExpressionPicker, {
  PickerSection,
  type PickerPreview,
  type PickerRailEntry
} from '../../emojis/components/ExpressionPicker'
import ServerIcon from '../../../shared/ui/ServerIcon'
import {
  externalNotice,
  frequentItems,
  itemPreview,
  serverSections,
  type PickerServer,
  type ServerSection
} from '../../emojis/lib/pickerSections'
import { useExternalAccess, type PickerDestination } from '../../emojis/hooks/useExternalAccess'
import { rankedRecent, useRecentExpressions } from '../../emojis/store/recentExpressions'

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2'
const ROW_PX = 88
const HEADER_PX = 28
const ROW_ITEMS = 3
const EAGER_SECTIONS = 2
const FREQUENT_LIMIT = 6
const FREQUENT_ID = 'sticker:frequent'
const NO_SERVERS: PickerServer[] = []

const sectionHeight = (count: number): number => HEADER_PX + Math.max(Math.ceil(count / ROW_ITEMS), 1) * ROW_PX

/** Contador e "Nova figurinha" do servidor atual. */
function ServerStickerBar({ count, canAdd, onAdd }: { count: number; canAdd: boolean; onAdd?: () => void }): React.JSX.Element {
  return (
    <div className="mb-2 flex shrink-0 items-center justify-between">
      <span className="text-ds-xs text-muted">{count} / 60 figurinhas</span>
      {canAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="focus-ring flex min-h-7 cursor-pointer items-center gap-1 rounded-md bg-brand/30 px-2 py-1 text-ds-xs font-medium text-brand transition-colors hover:bg-brand/50 max-md:min-h-9"
        >
          <PlusIcon className="h-3 w-3" />
          <span>Nova figurinha</span>
        </button>
      )}
    </div>
  )
}

/** O servidor atual sem figurinhas: o aviso e, com a permissão, o primeiro envio. */
function NoStickersYet({ canAdd, onAdd }: { canAdd: boolean; onAdd?: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center gap-2 p-4 text-center text-ds-xs text-faint">
      <span>Nenhuma figurinha no servidor ainda.</span>
      {canAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="focus-ring cursor-pointer rounded-lg bg-fg/10 px-3 py-1.5 text-ds-xs text-strong transition-colors hover:bg-fg/20"
        >
          Adicionar a primeira
        </button>
      )}
    </div>
  )
}

const packSectionId = (pack: StickerPack): string => `sticker:pack:${pack.id}`

/** A primeira figurinha do pacote faz o papel do ícone de servidor. */
function PackIcon({ pack, className }: { pack: StickerPack; className: string }): React.JSX.Element {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center ${className}`}>
      <StickerImage sticker={pack.stickers[0]} />
    </span>
  )
}

/** De onde vem a figurinha, no rodapé: o servidor ou, no pacote do app, a Salinha. */
function stickerPreview(sticker: ServerSticker, servers: PickerServer[], disabled: boolean): PickerPreview {
  const media = <StickerImage sticker={sticker} />
  if (!sticker.server_id) {
    return { title: sticker.name, detail: APP_ORIGIN, media, aside: <SalinhaMarkIcon size={24} className="shrink-0 text-muted" /> }
  }
  const server = servers.find((s) => s.id === sticker.server_id)
  return {
    ...itemPreview(sticker.name, server?.name, disabled),
    media,
    aside: server && <ServerIcon name={server.name} iconUrl={server.icon_url} lazy />
  }
}

/** Os pacotes do app e as figurinhas dos servidores em seções, os usados com frequência e quem é quem. */
function useStickerSections(
  serverId: string | null | undefined,
  search: string
): {
  packs: StickerPack[]
  sections: ServerSection<ServerSticker>[]
  byId: Map<string, ServerSticker>
  frequent: ServerSticker[]
  servers: PickerServer[]
  count: number
  meId: string | undefined
} {
  const stickersByServer = useStickerStore((s) => s.stickersByServer)
  const allPacks = useStickerPackStore((s) => s.packs)
  const servers = useServerStore((s) => s.servers) ?? NO_SERVERS
  const meId = useAuthStore((s) => s.user?.id)
  const recent = useRecentExpressions((s) => s.sticker)
  useEffect(() => useRecentExpressions.getState().load(meId), [meId])

  const packs = useMemo(() => filterPacks(allPacks, search), [allPacks, search])
  const sections = useMemo(
    () =>
      serverSections({
        servers,
        itemsOf: (id) => stickersByServer[id] ?? [],
        nameOf: (s: ServerSticker) => s.name,
        currentId: serverId,
        search
      }),
    [servers, stickersByServer, serverId, search]
  )
  const byId = useMemo(() => {
    const all = [...allPacks.map((p) => p.stickers), ...Object.values(stickersByServer)].flat()
    return new Map(all.map((s): [string, ServerSticker] => [s.id, s]))
  }, [allPacks, stickersByServer])
  const frequent = useMemo(
    () => frequentItems(rankedRecent(recent), (id) => byId.get(id), [], FREQUENT_LIMIT),
    [recent, byId]
  )
  const count = serverId ? (stickersByServer[serverId]?.length ?? 0) : 0
  return { packs, sections, byId, frequent, servers, count, meId }
}

/** O que a pessoa pode fazer com as figurinhas neste destino. */
function useStickerRights({ serverId, channelId }: PickerDestination): {
  allowed: boolean
  canModerate: boolean
  canAdd: boolean
} {
  const viewing = useServerStore((s) => Boolean(serverId && s.currentServer?.id === serverId))
  const access = useServerAccess()
  return {
    allowed: useExternalAccess({ serverId, channelId }),
    canModerate: viewing && access.can(Perm.MANAGE_EXPRESSIONS),
    // Só dá para conferir cargos do servidor aberto; em outro, o servidor decide.
    canAdd: !viewing || access.can(Perm.ADD_STICKERS)
  }
}

/**
 * Aba "Figurinhas" do seletor de mídia: trilho e seções, com o pacote do app na
 * temporada em cima e depois os servidores da pessoa, o atual primeiro. Figurinha de outro servidor fica desabilitada, com
 * o motivo, sem a permissão de usá-las aqui.
 */
export default function StickersTab({
  serverId,
  channelId,
  search,
  onAdd,
  onSelectSticker
}: PickerDestination & {
  search: string
  /** Ausente: aqui só se escolhe, sem "Nova figurinha" (ex.: o editor de foto). */
  onAdd?: () => void
  onSelectSticker: (sticker: ServerSticker) => void
}): React.JSX.Element {
  const deleteSticker = useStickerStore((s) => s.deleteSticker)
  const record = useRecentExpressions((s) => s.record)
  const { packs, sections, byId, frequent, servers, count, meId } = useStickerSections(serverId, search)
  const { allowed, canModerate, canAdd: mayAdd } = useStickerRights({ serverId, channelId })
  const canAdd = mayAdd && onAdd !== undefined
  const searching = search.trim() !== ''
  const showFrequent = !searching && frequent.length > 0

  // A do pacote do app não é de fora: vai em qualquer lugar.
  const isDisabled = (s: ServerSticker): boolean => !allowed && s.server_id !== '' && s.server_id !== serverId
  const pick = (s: ServerSticker): void => {
    record('sticker', s.id)
    onSelectSticker(s)
  }
  const handleDelete = (toDelete: ServerSticker): void => {
    deleteSticker(toDelete.server_id, toDelete.id).catch((err) => {
      showToast.error(errorMessage(err, 'Não foi possível excluir a figurinha.'))
    })
  }
  const canDeleteSticker = (s: ServerSticker): boolean =>
    s.uploader_id === meId || (s.server_id === serverId && canModerate)

  const rail: PickerRailEntry[] = [
    ...packs.map((p) => ({ sectionId: packSectionId(p), label: p.name, icon: <PackIcon pack={p} className="size-8" /> })),
    ...(showFrequent ? [{ sectionId: FREQUENT_ID, label: 'Usados com frequência', icon: <ClockIcon size={20} /> }] : []),
    ...sections.map((s) => ({
      sectionId: `sticker:${s.server.id}`,
      label: s.server.name,
      icon: <ServerIcon name={s.server.name} iconUrl={s.server.icon_url} lazy />
    }))
  ]

  const describe = (key: string): PickerPreview | null => {
    const sticker = byId.get(key)
    return sticker ? stickerPreview(sticker, servers, isDisabled(sticker)) : null
  }

  const renderItem = (s: ServerSticker): React.JSX.Element => (
    <StickerItem key={s.id} sticker={s} disabled={isDisabled(s)} canDelete={canDeleteSticker(s)} onSelect={pick} onDelete={handleDelete} />
  )

  return (
    <ExpressionPicker
      rail={rail}
      header={serverId && <ServerStickerBar count={count} canAdd={canAdd} onAdd={onAdd} />}
      notice={externalNotice(allowed, sections)}
      describe={describe}
      idleHint="Passe o mouse ou toque em uma figurinha para ver de onde ela vem."
    >
      {packs.map((pack) => (
        <PickerSection
          key={pack.id}
          id={packSectionId(pack)}
          title={pack.name}
          icon={<PackIcon pack={pack} className="size-5" />}
          eager
          estimatedHeight={sectionHeight(pack.stickers.length)}
        >
          <div className={GRID}>{pack.stickers.map(renderItem)}</div>
        </PickerSection>
      ))}
      {showFrequent && (
        <PickerSection id={FREQUENT_ID} title="Usados com frequência" icon={<ClockIcon size={12} />} eager estimatedHeight={sectionHeight(frequent.length)}>
          <div className={GRID}>{frequent.map(renderItem)}</div>
        </PickerSection>
      )}
      {sections.map((section, i) => (
        <PickerSection
          key={section.server.id}
          id={`sticker:${section.server.id}`}
          title={section.server.name}
          icon={<ServerIcon name={section.server.name} iconUrl={section.server.icon_url} size="xs" lazy />}
          eager={searching || i < EAGER_SECTIONS}
          estimatedHeight={sectionHeight(section.items.length)}
        >
          {section.items.length === 0 ? <NoStickersYet canAdd={canAdd} onAdd={onAdd} /> : <div className={GRID}>{section.items.map(renderItem)}</div>}
        </PickerSection>
      ))}
      {sections.length + packs.length === 0 && (
        <div className="p-4 text-center text-ds-xs text-faint">
          {searching ? 'Nenhuma figurinha encontrada.' : 'Nenhuma figurinha nos seus servidores ainda.'}
        </div>
      )}
    </ExpressionPicker>
  )
}
