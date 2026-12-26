// Funções que só o app sabe se foram usadas (docs/adr/0137). Lista fechada, igual
// às FromApp de backend/internal/usageobs/catalog.go: o servidor ignora o resto.
// As demais o banco ou o servidor já contam; não repetir aqui.
export const APP_FEATURES = [
  'camera',
  'fundo_da_camera',
  'reducao_de_ruido',
  'apertar_para_falar',
  'overlay',
  'live_flutuante',
  'ver_perfil',
  'troca_rapida',
  'tema',
  'tema_proprio',
  'icone_do_app',
  'abrir_plugin',
  'mostrar_jogo',
  'mostrar_musica',
  'retrospectiva'
] as const

export type AppFeature = (typeof APP_FEATURES)[number]
