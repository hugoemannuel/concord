import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { darkColors, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { DRAW_COLORS, DRAW_WIDTHS, type DrawTool } from '../lib/drawing'
import { clearStrokes, undoStroke } from '../lib/drawingEvents'
import { useDrawingStore } from '../store/drawingStore'

const TOOLS: { id: DrawTool; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'pen', label: 'Caneta', icon: 'pencil' },
  { id: 'highlighter', label: 'Marca-texto', icon: 'brush' },
  { id: 'laser', label: 'Laser (Desaparece)', icon: 'flash' },
  { id: 'eraser', label: 'Borracha', icon: 'backspace' }
]

interface ChoiceProps {
  label: string
  selected: boolean
  onPress: () => void
  children: ReactNode
}

function Choice({ label, selected, onPress, children }: ChoiceProps) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.choice, selected && styles.selected]}>
      {children}
    </Pressable>
  )
}

/** As ferramentas de desenho, na barra de baixo da tela cheia. Rola para o lado no celular em pé. */
export function DrawToolbar({ sharerId, onClose }: { sharerId: string; onClose: () => void }) {
  const pen = useDrawingStore((s) => s.pen)
  const setPen = useDrawingStore((s) => s.setPen)
  return (
    <View style={styles.bar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
        {TOOLS.map(({ id, label, icon }) => (
          <Choice key={id} label={label} selected={pen.tool === id} onPress={() => setPen({ tool: id })}>
            <Ionicons name={icon} size={20} color={darkColors.white} />
          </Choice>
        ))}
        {pen.tool === 'eraser'
          ? null
          : DRAW_COLORS.map(({ value, label }) => (
              <Choice key={value} label={label} selected={pen.color === value} onPress={() => setPen({ color: value })}>
                <View style={[styles.color, { backgroundColor: value }]} />
              </Choice>
            ))}
        {pen.tool === 'eraser'
          ? null
          : DRAW_WIDTHS.map((width) => (
              <Choice key={width} label={`Espessura ${width}`} selected={pen.width === width} onPress={() => setPen({ width })}>
                <View style={[styles.dot, { width: width + 3, height: width + 3 }]} />
              </Choice>
            ))}
        <IconButton icon="arrow-undo" label="Desfazer meu último traço" onMedia onPress={() => undoStroke(sharerId)} />
        <IconButton icon="trash" label="Limpar todas as anotações" onMedia onPress={() => clearStrokes(sharerId)} />
      </ScrollView>
      <IconButton icon="close" label="Fechar ferramentas de desenho" onMedia onPress={onClose} />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  scroll: { flex: 1 },
  row: { alignItems: 'center', gap: spacing.xs },
  choice: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  selected: { backgroundColor: 'rgba(255,255,255,0.25)' },
  color: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  dot: { borderRadius: radius.pill, backgroundColor: darkColors.white }
})
