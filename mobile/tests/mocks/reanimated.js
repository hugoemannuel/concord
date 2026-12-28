/** Reanimated sem animação: o valor final sai na hora. Usado pelo jest.setup.js e pelo teste das rotas. */
const { useRef } = require('react')
const { Text, View } = require('react-native')
module.exports = {
  __esModule: true,
  default: { View, Text, createAnimatedComponent: (component) => component },
  useSharedValue: (initial) => {
    const ref = useRef(null)
    if (ref.current === null) ref.current = { value: initial }
    return ref.current
  },
  useAnimatedStyle: (style) => style(),
  useDerivedValue: (compute) => ({ value: compute() }),
  withTiming: (value, _config, done) => {
    done?.(true)
    return value
  },
  withRepeat: (value) => value,
  cancelAnimation: () => {},
  Easing: { linear: (t) => t, sin: (t) => t, inOut: (f) => f },
  // Usados por dentro do gesture-handler (detector e eventos dos gestos).
  isSharedValue: () => false,
  useEvent: () => () => {},
  useHandler: () => ({ context: {}, doDependenciesDiffer: false }),
  useComposedEventHandler: () => () => {},
  setGestureState: () => {},
  // Animações de entrada e saída (toast, folhas): no Jest não animam; `.duration()` só encadeia.
  ...Object.fromEntries(
    ['FadeIn', 'FadeOut', 'FadeInDown', 'FadeOutDown', 'FadeInUp', 'FadeOutUp', 'SlideInLeft', 'SlideOutLeft', 'SlideOutDown'].map((name) => {
      const layout = { duration: () => layout, delay: () => layout }
      return [name, layout]
    })
  )
}
