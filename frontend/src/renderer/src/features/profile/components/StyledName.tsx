import { useScopedMemberProfile } from '../../memberProfiles/hooks/useProfileScope'
import { useProfileStore } from '../store/profileStore'
import {
  nameEndPadding,
  nameGraphemes,
  nameStyleCss,
  resolveNameStyle,
  type NameStyle,
  type NameStyleCss
} from '../lib/nameStyle'
import { rolePaintFor, type RolePaint } from '../../servers/lib/rolePaint'
import '../../../assets/nameStyle.css'

/** O texto do nome do jeito que o efeito anima: letra por letra, numa janela ou corrido. */
function NameText({ name, css }: { name: string; css: NameStyleCss }): React.JSX.Element {
  if (css.typed) {
    return (
      <span className="name-type-window">
        <span>{name}</span>
      </span>
    )
  }
  if (!css.letters) return <>{name}</>
  // Onda: cada letra num span com atraso próprio (só CSS anima). O leitor de
  // tela lê o nome inteiro, não letra por letra.
  return (
    <>
      <span className="sr-only">{name}</span>
      {nameGraphemes(name).map((ch, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="name-wave-ch"
          style={{ '--i': i } as React.CSSProperties}
        >
          {ch}
        </span>
      ))}
    </>
  )
}

/**
 * Nome de exibição com a fonte/efeito que a pessoa escolheu. O estilo mais novo
 * vem do perfil conhecido (evento user:update); sem ele, vale o `style` que veio
 * junto com a mensagem/membro; sem nenhum, é o texto normal.
 * Só para o nome de exibição: apelido de servidor não leva estilo. `style={null}`
 * diz que há apelido em uso (sem estilo, nem o do perfil ao vivo). Dentro de um
 * servidor, o estilo escolhido para lá ganha de tudo (vale também no apelido).
 *
 * `rolePaint` é a cor do cargo: o degradê só entra quando o estilo da pessoa não
 * tem cor nem efeito, como a cor lisa, que o nome herda de quem está em volta.
 */
export default function StyledName({
  name,
  userId,
  style,
  rolePaint,
  className = ''
}: {
  name: string
  userId?: string
  style?: Partial<NameStyle> | null
  rolePaint?: RolePaint
  className?: string
}): React.JSX.Element {
  const live = useProfileStore((s) => (userId ? s.profiles[userId]?.name_style : undefined))
  const scoped = useScopedMemberProfile(userId)?.name_style
  const resolved = resolveNameStyle(scoped ?? (style === null ? null : (live ?? style)))
  const css = nameStyleCss(resolved)
  const roleVars = rolePaintFor(rolePaint, resolved)
  const boxStyle = { ...css.style, ...nameEndPadding(resolved), ...roleVars }
  const classes = [className, css.className, roleVars && 'role-paint'].filter(Boolean).join(' ') || undefined

  const steps = css.typed && { '--name-steps': Math.max(1, nameGraphemes(name).length) }
  return (
    <span className={classes} style={{ ...boxStyle, ...steps }} data-text={css.copy ? name : undefined}>
      <NameText name={name} css={css} />
    </span>
  )
}
