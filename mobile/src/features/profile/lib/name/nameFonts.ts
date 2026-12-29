// As fontes do estilo de nome: as mesmas do desktop (assets/nameFonts.css), só o alfabeto latino e um peso por
// família. Os arquivos são os do @fontsource que o desktop usa, em TTF. Todas OFL (assets/fonts/nome/OFL.txt).

/** Arquivo de cada fonte (o id é o do backend); "default" é a letra do app. */
export const NAME_FONT_FILES: Record<string, number> = {
  tempo: require('../../../../../assets/fonts/nome/bitter.ttf'),
  sakura: require('../../../../../assets/fonts/nome/pacifico.ttf'),
  jellybean: require('../../../../../assets/fonts/nome/chango.ttf'),
  modern: require('../../../../../assets/fonts/nome/montserrat.ttf'),
  medieval: require('../../../../../assets/fonts/nome/cinzel-decorative.ttf'),
  bit8: require('../../../../../assets/fonts/nome/press-start-2p.ttf'),
  vampyre: require('../../../../../assets/fonts/nome/grenze-gotisch.ttf'),
  handwritten: require('../../../../../assets/fonts/Caveat.ttf'),
  slab: require('../../../../../assets/fonts/nome/zilla-slab.ttf'),
  condensed: require('../../../../../assets/fonts/nome/oswald.ttf'),
  mono: require('../../../../../assets/fonts/nome/jetbrains-mono.ttf'),
  retro: require('../../../../../assets/fonts/nome/bungee.ttf'),
  pixel: require('../../../../../assets/fonts/nome/silkscreen.ttf'),
  terminal: require('../../../../../assets/fonts/nome/vt323.ttf'),
  script: require('../../../../../assets/fonts/nome/dancing-script.ttf'),
  elegant: require('../../../../../assets/fonts/nome/great-vibes.ttf'),
  gothic: require('../../../../../assets/fonts/nome/unifrakturmaguntia.ttf'),
  space: require('../../../../../assets/fonts/nome/space-mono.ttf'),
  rounded: require('../../../../../assets/fonts/nome/fredoka.ttf'),
  soft: require('../../../../../assets/fonts/nome/comfortaa.ttf'),
  marquee: require('../../../../../assets/fonts/nome/lobster.ttf'),
  arcade: require('../../../../../assets/fonts/nome/righteous.ttf'),
  disco: require('../../../../../assets/fonts/nome/monoton.ttf'),
  cartoon: require('../../../../../assets/fonts/nome/bangers.ttf'),
  scifi: require('../../../../../assets/fonts/nome/orbitron.ttf'),
  horror: require('../../../../../assets/fonts/nome/creepster.ttf')
}

/** O nome com que a fonte é registrada no aparelho. */
export const nameFontFamily = (id: string): string => `nome-${id}`
