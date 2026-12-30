import { useRef, useState } from 'react'
import { CHOSEN_STATUSES, STATUS_META, type PresenceStatus } from '../../../friends/lib/presenceStatus'
import BotCardExtras from '../../../bots/components/card/BotCardExtras'
import { isBotUser } from '../../../music/lib/bots'
import ModerateProfileButton from '../../../moderacao/components/ModerateProfileButton'
import ReportProfileButton from '../../../reports/components/ReportProfileButton'
import { useRetrospectivaStore } from '../../../retrospectiva/store/retrospectivaStore'
import { useThemeStore } from '../../../settings/store/themeStore'
import StatusIcon from '../../../../shared/ui/StatusIcon'
import { AtIcon, ChevronRightIcon, PencilIcon, SparkleIcon } from '../../../../shared/ui/icons'
import type { ProfileCardView } from '../../lib/profileCardView'
import { CARD_BG } from '../../lib/profileTheme'
import { changeMyStatus } from '../../store/meActions'
import CardActions from './CardActions'
import CopyProfileButton from './CopyProfileButton'

// O pé do cartão de perfil: no meu, editar perfil, apelido e status; no dos
// outros, mensagem, amizade, copiar o perfil, apelido no servidor e denúncia.

/** Altura aproximada do submenu de status (4 opções, duas com descrição). */
const STATUS_MENU_HEIGHT = 230

function MenuButton({
  icon,
  label,
  onClick,
  trailing
}: {
  icon: React.ReactNode
  label: string
  onClick?: () => void
  trailing?: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-left text-ds-sm font-medium text-normal transition-colors hover:bg-fg/10 hover:text-strong"
    >
      <span className="flex h-4 w-4 shrink-0 items-center justify-center text-muted">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trailing}
    </button>
  )
}

/** "Online ›" com o submenu dos status ao lado, como no Discord. */
function StatusMenu({ status }: { status: PresenceStatus }): React.JSX.Element {
  // O submenu tem o fundo do app: volta ao tema de cor mesmo num cartão com fundo próprio.
  const appTheme = useThemeStore((s) => s.theme)
  const [open, setOpen] = useState(false)
  const [upward, setUpward] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)
  const show = (): void => {
    // Perto do fim da janela (cartão da barra de baixo), abre para cima.
    const rect = ref.current?.getBoundingClientRect()
    setUpward(Boolean(rect && rect.top + STATUS_MENU_HEIGHT > window.innerHeight - 8))
    setOpen(true)
  }
  return (
    <div ref={ref} className="relative" onMouseEnter={show} onMouseLeave={() => setOpen(false)}>
      <MenuButton
        icon={<StatusIcon status={status} size={12} />}
        label={STATUS_META[status].label}
        onClick={() => (open ? setOpen(false) : show())}
        trailing={<ChevronRightIcon size={16} className="text-muted" />}
      />
      {open && (
        // pl-3 em vez de margem: o mouse passa do botão para o menu sem fechar.
        <div className={`absolute left-full z-10 pl-3 ${upward ? 'bottom-0' : 'top-0'}`}>
          <div
            role="menu"
            data-theme={appTheme}
            className="pt-ink-keep w-64 rounded-lg border border-subtle p-1.5 shadow-2xl"
            style={{ background: CARD_BG }}
          >
            {CHOSEN_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                role="menuitemradio"
                aria-checked={status === s}
                onClick={() => {
                  setOpen(false)
                  void changeMyStatus(s)
                }}
                className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-fg/10"
              >
                <StatusIcon status={s} size={12} className="mt-1" />
                <span className="min-w-0">
                  <span className="block text-ds-sm font-medium text-strong">
                    {STATUS_META[s].label}
                  </span>
                  {STATUS_META[s].description && (
                    <span className="block text-ds-xs leading-snug text-muted">
                      {STATUS_META[s].description}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function NicknameButton({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <MenuButton
      icon={<AtIcon size={16} />}
      label="Alterar apelido"
      onClick={onClick}
    />
  )
}

interface FooterProps {
  view: ProfileCardView
  userId: string
  /** O servidor de onde vem o perfil mostrado (sem ele, o perfil global). */
  serverId?: string
  close: () => void
  onEditProfile: () => void
  onEditNickname: () => void
}

/** A retrospectiva do ano, só enquanto está aberta (ADR 0125). */
function RetrospectivaButton({ close }: { close: () => void }): React.JSX.Element | null {
  const available = useRetrospectivaStore((s) => s.available)
  const year = useRetrospectivaStore((s) => s.year)
  if (!available) return null
  const watch = (): void => {
    close()
    void useRetrospectivaStore.getState().show()
  }
  return <MenuButton icon={<SparkleIcon size={16} />} label={`Retrospectiva ${year}`} onClick={watch} />
}

/** No próprio cartão: editar perfil, apelido, retrospectiva e status. */
function MeMenu({ view, close, onEditProfile, onEditNickname }: FooterProps): React.JSX.Element {
  return (
    <div className="mt-3 rounded-lg bg-input p-1.5">
      <MenuButton
        icon={<PencilIcon className="h-4 w-4" />}
        label="Editar perfil"
        onClick={onEditProfile}
      />
      {view.canNickname && <NicknameButton onClick={onEditNickname} />}
      <RetrospectivaButton close={close} />
      <div className="mx-2 my-1 h-px bg-fg/10" />
      <StatusMenu status={view.status} />
    </div>
  )
}

function NicknameRow({ view, onEditNickname }: FooterProps): React.JSX.Element | null {
  if (!view.canNickname) return null
  return (
    <div className="mt-2 rounded-lg bg-input p-1.5">
      <NicknameButton onClick={onEditNickname} />
    </div>
  )
}

export default function CardFooter(props: FooterProps): React.JSX.Element {
  const { view, userId, serverId, close } = props
  if (view.isMe) return <MeMenu {...props} />
  // Maestro e Salinha Bot: ninguém fala com eles nem os denuncia.
  const systemBot = isBotUser(userId)
  return (
    <>
      {!systemBot && view.isBot && <BotCardExtras botId={userId} close={close} />}
      {!systemBot && (
        <CardActions
          userId={userId}
          name={view.actionName}
          displayName={view.card.display_name}
          // Bot não tem amizade: sem o @, não há "Adicionar amigo".
          username={view.isBot ? undefined : view.card.username}
          relationship={view.link}
          onClose={close}
        />
      )}
      {!view.isBot && (
        <CopyProfileButton target={{ userId, name: view.actionName, serverId }} onOpen={close} />
      )}
      <NicknameRow {...props} />
      <ModerateProfileButton userId={userId} name={view.actionName} isBot={view.isBot} onOpen={close} />
      <ReportProfileButton
        userId={userId}
        displayName={view.card.display_name}
        username={view.card.username}
        avatarUrl={view.card.avatar_url}
        inServer={view.inServer}
        hidden={systemBot}
        onOpen={close}
      />
    </>
  )
}
