import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { UnsavedBar } from '../../../../shared/ui/UnsavedBar'
import { MAX_BIO, MAX_DISPLAY_NAME } from '../../../profile/lib/profileValidation'
import { BannerColorField } from '../../../settings/components/profile/FieldEditors'
import { deleteBotImage, updateBot, uploadBotImage, type Bot, type BotImage } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { botTextErrors, botTextPatch, MAX_BOT_DESCRIPTION, textOfBot, type BotText } from '../../lib/botText'
import { useMyBotsStore } from '../../store/myBotsStore'
import { Panel } from '../Panel'
import { BotBannerField } from './BotBannerField'
import { BotPhotoField } from './BotPhotoField'
import { BotPreview } from './BotPreview'

function Field({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
      <Text style={styles.hint}>{hint}</Text>
    </View>
  )
}

/** Foto e banner: salvam na hora, como os da conta no celular. */
function BotImages({ bot }: { bot: Bot }) {
  const { busy, run } = useBusy()
  const keep = (saved: Promise<Bot>): void => void run(async () => useMyBotsStore.getState().replace(await saved))
  const handlers = (kind: BotImage) => ({
    onPick: (file: Parameters<typeof uploadBotImage>[2]) => keep(uploadBotImage(bot.id, kind, file)),
    onRemove: () => keep(deleteBotImage(bot.id, kind))
  })
  return (
    <>
      <Field title="Foto" hint="PNG, JPG, WebP ou GIF, até 10 MB.">
        <BotPhotoField name={bot.name} uri={bot.avatar_url} busy={busy} {...handlers('avatar')} />
      </Field>
      <Field title="Banner" hint="A faixa no topo do cartão.">
        <BotBannerField hasBanner={Boolean(bot.banner_url)} busy={busy} {...handlers('banner')} />
      </Field>
    </>
  )
}

interface BotProfilePanelProps {
  bot: Bot
  /** Há mudanças por salvar: a ficha segura a saída. */
  onDirty: (dirty: boolean) => void
}

/** O que os outros veem do bot, com a prévia do cartão. Imagens salvam na hora; textos e cor, no Salvar. */
export function BotProfilePanel({ bot, onDirty }: BotProfilePanelProps) {
  const [draft, setDraft] = useState<BotText>(() => textOfBot(bot))
  const { busy, run } = useBusy()
  const errors = botTextErrors(draft)
  const patch = botTextPatch(bot, draft)
  const dirty = Object.keys(patch).length > 0
  const change = (part: Partial<BotText>): void => setDraft((d) => ({ ...d, ...part }))
  const save = (): void =>
    void run(async () => {
      const saved = await updateBot(bot.id, patch)
      useMyBotsStore.getState().replace(saved)
      setDraft(textOfBot(saved))
      showToast('Perfil do bot salvo.')
    })
  useEffect(() => {
    onDirty(dirty)
    return () => onDirty(false)
  }, [dirty, onDirty])
  return (
    <>
      <Panel title="Como os outros veem">
        <BotPreview bot={bot} draft={draft} />
      </Panel>
      {dirty ? <UnsavedBar saving={busy} problem={Object.values(errors)[0] ?? null} onReset={() => setDraft(textOfBot(bot))} onSave={save} /> : null}
      <Panel title="Perfil">
        <Input label="Nome" value={draft.name} maxLength={MAX_DISPLAY_NAME} error={errors.name} onChangeText={(name) => change({ name })} />
        <BotImages bot={bot} />
        <BannerColorField value={draft.accent_color} onChange={(accent_color) => change({ accent_color })} />
        <Input label="Sobre" placeholder="ex.: Cuido da porta. Escreva /regras para ver as regras." value={draft.bio} maxLength={MAX_BIO} error={errors.bio} multiline style={styles.long} onChangeText={(bio) => change({ bio })} />
        <Text style={styles.hint}>Aparece no cartão de perfil dele.</Text>
        <Input
          label="Descrição"
          placeholder="ex.: Dá boas-vindas, sorteia prêmios e lembra dos aniversários."
          value={draft.description}
          maxLength={MAX_BOT_DESCRIPTION}
          error={errors.description}
          multiline
          style={styles.long}
          onChangeText={(description) => change({ description })}
        />
        <Text style={styles.hint}>Quem for adicionar o bot lê isto antes, na vitrine e no link.</Text>
      </Panel>
    </>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  long: { minHeight: 72, paddingVertical: spacing.sm, textAlignVertical: 'top' }
})
