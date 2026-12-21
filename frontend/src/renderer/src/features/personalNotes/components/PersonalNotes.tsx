import { useEffect, useId } from 'react'
import { normalizeNickname } from '../../servers/lib/serverNames'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { LockIcon } from '../../../shared/ui/icons'
import { useAutoSave } from '../hooks/useAutoSave'
import { NOTES_COPY as COPY } from '../lib/copy'
import { MAX_FRIEND_NICKNAME, MAX_NOTE } from '../lib/saveDraft'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'

// O que anoto sobre a pessoa, no cartão de perfil dela. Só eu vejo: nada aqui
// aparece para ela nem para mais ninguém.

const FIELD =
  'focus-ring -mx-1.5 w-[calc(100%+0.75rem)] rounded border border-transparent bg-transparent px-1.5 text-ds-sm text-normal transition-colors placeholder:text-faint hover:border-subtle focus:bg-floating'

function NicknameField({ userId }: { userId: string }): React.JSX.Element {
  const id = useId()
  const saved = useFriendNicknameStore((s) => s.nicknames[userId] ?? '')
  const field = useAutoSave(
    `nickname:${userId}`,
    saved,
    (value) => useFriendNicknameStore.getState().save(userId, value),
    COPY.nicknameSaveFailed
  )
  const check = normalizeNickname(field.value)
  return (
    <div>
      <SectionHeader as="p">
        <label htmlFor={id}>{COPY.nicknameLabel}</label>
      </SectionHeader>
      <input
        id={id}
        {...field}
        maxLength={MAX_FRIEND_NICKNAME}
        placeholder={COPY.nicknamePlaceholder}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={!check.ok}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className={`${FIELD} h-10 sm:h-8`}
      />
      {!check.ok && <p role="alert" className="text-ds-xs text-danger">{check.error}</p>}
    </div>
  )
}

function NoteField({ userId }: { userId: string }): React.JSX.Element {
  const id = useId()
  const saved = usePersonalNoteStore((s) => s.notes[userId])
  const failed = usePersonalNoteStore((s) => Boolean(s.failed[userId]))
  const load = usePersonalNoteStore((s) => s.load)
  const field = useAutoSave(
    `note:${userId}`,
    saved ?? '',
    (value) => usePersonalNoteStore.getState().save(userId, value),
    COPY.noteSaveFailed
  )
  useEffect(() => {
    void load(userId)
  }, [userId, load])

  // Sem saber o que já está escrito, o campo não abre: salvar apagaria a nota.
  if (saved === undefined && failed) {
    return (
      <div role="status">
        <SectionHeader as="p">{COPY.noteLabel}</SectionHeader>
        <p className="text-ds-sm text-muted">{COPY.noteFailed}</p>
        <button
          type="button"
          onClick={() => void load(userId)}
          className="focus-ring cursor-pointer rounded py-1 text-ds-sm font-medium text-link hover:underline"
        >
          {COPY.retry}
        </button>
      </div>
    )
  }
  return (
    <div>
      <SectionHeader as="p">
        <label htmlFor={id}>{COPY.noteLabel}</label>
      </SectionHeader>
      <textarea
        id={id}
        {...field}
        disabled={saved === undefined}
        maxLength={MAX_NOTE}
        rows={1}
        placeholder={saved === undefined ? COPY.noteLoading : COPY.notePlaceholder}
        className={`${FIELD} block max-h-32 min-h-10 resize-none py-1.5 [field-sizing:content] sm:min-h-8`}
      />
    </div>
  )
}

/** Apelido (só de amigo) e nota sobre a pessoa. Use com `key={userId}`: trocar de pessoa salva a anterior. */
export default function PersonalNotes({
  userId,
  friend,
  hidden = false
}: {
  userId: string
  friend: boolean
  /** No meu cartão e no de bot não há o que anotar. */
  hidden?: boolean
}): React.JSX.Element | null {
  if (hidden) return null
  return (
    <section className="mt-3 flex flex-col gap-2 rounded-lg bg-input p-3">
      {friend && <NicknameField userId={userId} />}
      <NoteField userId={userId} />
      <p className="flex items-center gap-1 text-ds-xs text-muted">
        <LockIcon size={12} className="shrink-0" />
        {COPY.privacy}
      </p>
    </section>
  )
}
