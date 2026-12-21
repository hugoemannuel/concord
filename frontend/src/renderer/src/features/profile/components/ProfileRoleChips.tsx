import { paintOver, rolePaint, type ColoredRole, type RolePaint } from '../../servers/lib/rolePaint'
import OwnerCrown from '../../servers/components/OwnerCrown'
import type { Ink } from '../lib/profileInk'
import { readableColor } from '../lib/readableColor'
import StyledName from './StyledName'

/** Cor de cargo sem cor definida. */
const DEFAULT_ROLE_COLOR = '#99aab5'

interface Look {
  /** Cores do fundo do perfil; vazio é perfil sem tema. */
  background: string[]
  ink: Ink
}

interface Props extends Look {
  roles: (ColoredRole & { id: string; name: string })[]
  /**
   * Quando vem, a pessoa é o dono do servidor: a coroa abre a lista. O dono não
   * é um cargo; sem cargo nenhum, a coroa vem com "Sem cargo".
   */
  owner?: { label: string; color: string }
}

function Chip({
  role,
  background,
  ink
}: Look & { role: Props['roles'][number] }): React.JSX.Element {
  const paint = rolePaint(role)
  const text = readableColor(paint?.color ?? DEFAULT_ROLE_COLOR, background, ink)
  const onCard: RolePaint | undefined = paint && { ...paint, vars: paintOver(role, background, ink) }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md bg-fg/5 px-2 py-0.5 text-ds-xs font-semibold"
      style={{ color: text }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: paint?.vars ? paint.swatch : text }} />
      <StyledName name={role.name} style={null} rolePaint={onCard} />
    </span>
  )
}

/** Cargos do membro, com a cor legível no fundo do perfil. */
export default function ProfileRoleChips({
  roles,
  owner,
  background,
  ink
}: Props): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {owner && <OwnerCrown className="h-4 w-4" />}
      {owner && roles.length === 0 && (
        <span className="text-ds-xs" style={{ color: readableColor('#9ca3af', background, ink) }}>
          Sem cargo
        </span>
      )}
      {roles.map((r) => (
        <Chip key={r.id} role={r} background={background} ink={ink} />
      ))}
    </div>
  )
}

/** "Faixa Prata", na cor da faixa quando ela lê no fundo do perfil. */
export function TierName({
  name,
  color,
  background,
  ink
}: Look & { name: string; color: string }): React.JSX.Element {
  return <span style={{ color: readableColor(color, background, ink) }}>Faixa {name}</span>
}
