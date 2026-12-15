package cosmetics

import (
	"fmt"
	"strings"
)

// DecorationNone desliga a moldura herdada em um perfil de servidor.
const DecorationNone = "none"

// DecorationVersion entra na query (?v=...) das URLs imutáveis dos presets.
const DecorationVersion = "5"

// Preset descreve uma moldura pré-definida do catálogo fechado.
type Preset struct {
	ID       string
	Animated bool
}

// Presets lista todas as 255 molduras oficiais do catálogo (214 animadas + 41
// estáticas). O frontend confere esta lista 1:1 em decorationCatalog.test.ts.
var Presets = []Preset{
	// 1. Energia & Aura (21)
	{ID: "fumaca_neon", Animated: true},
	{ID: "fumaca_neon_rosa", Animated: true},
	{ID: "fumaca_neon_roxa", Animated: true},
	{ID: "fumaca_neon_ciano", Animated: true},
	{ID: "portal_galactico", Animated: true},
	{ID: "chamas_violeta", Animated: true},
	{ID: "chamas_esmeralda", Animated: true},
	{ID: "chamas_carmesim", Animated: true},
	{ID: "chamas_douradas", Animated: true},
	{ID: "devaneios_coloridos", Animated: true},
	{ID: "anel_eletrico", Animated: true},
	{ID: "aura_esmeralda", Animated: true},
	{ID: "vortice_cosmico", Animated: true},
	{ID: "onda_plasma", Animated: true},
	{ID: "prisma_arco_iris", Animated: true},
	{ID: "pulso_rubi", Animated: true},
	{ID: "nevoa_artica", Animated: true},
	{ID: "raio_dourado", Animated: true},
	{ID: "eclipse_solar", Animated: true},
	{ID: "halo_neon_azul", Animated: false},
	{ID: "holograma_ciano", Animated: false},

	// 2. Elementos (15)
	{ID: "fogo_vivo", Animated: true},
	{ID: "chamas_azuis", Animated: true},
	{ID: "gelo_cristalino", Animated: true},
	{ID: "neve_caindo", Animated: true},
	{ID: "tempestade_eletrica", Animated: true},
	{ID: "ondas_do_mar", Animated: true},
	{ID: "magma_vulcanico", Animated: true},
	{ID: "folhas_outono", Animated: true},
	{ID: "vento_espiral", Animated: true},
	{ID: "vento_esmeralda", Animated: true},
	{ID: "vento_celeste", Animated: true},
	{ID: "vento_dourado", Animated: true},
	{ID: "nuvem_chuvosa", Animated: true},
	{ID: "areia_dourada", Animated: false},
	{ID: "aurora_boreal", Animated: false},

	// 3. Natureza & Flores (12)
	{ID: "valsa_borboletas", Animated: true},
	{ID: "rosas_brancas", Animated: true},
	{ID: "sakura_caindo", Animated: true},
	{ID: "lotus_brilhante", Animated: true},
	{ID: "vinhas_misticas", Animated: true},
	{ID: "vagalumes", Animated: true},
	{ID: "flores_noturnas", Animated: true},
	{ID: "cogumelos_magicos", Animated: true},
	{ID: "chuva_petalas", Animated: true},
	{ID: "jardim_dourado", Animated: false},
	{ID: "girassois", Animated: false},
	{ID: "folhagem_tropical", Animated: false},

	// 4. Fofo & Bichinhos (21)
	{ID: "macacao_panda", Animated: true},
	{ID: "gato_preto", Animated: true},
	{ID: "gato_branco", Animated: true},
	{ID: "gato_rosa", Animated: true},
	{ID: "orelhas_coelho", Animated: true},
	{ID: "gatinho_lua", Animated: true},
	{ID: "capivara_zen", Animated: true},
	{ID: "raposa_laranja", Animated: true},
	{ID: "axolote_rosa", Animated: true},
	{ID: "nuvem_arco_iris", Animated: true},
	{ID: "sushi_salmao", Animated: true},
	{ID: "sapo_fofo", Animated: false},
	{ID: "urso_polar", Animated: false},
	{ID: "cachorrinho", Animated: false},
	{ID: "pato_nuvem", Animated: false},
	{ID: "abelhinha_mel", Animated: true},
	{ID: "joaninha_jardim", Animated: true},
	{ID: "ursinho_mel", Animated: true},
	{ID: "coelho_laco", Animated: true},
	{ID: "gatinho_morango", Animated: true},
	{ID: "ovelhinha_nuvem", Animated: true},

	// 5. Doçura & Encanto (20)
	{ID: "hello_kitty_laco", Animated: true},
	{ID: "kuromi_capuz", Animated: true},
	{ID: "my_melody_touca", Animated: true},
	{ID: "cinnamoroll_nuvem", Animated: true},
	{ID: "pompompurin_boina", Animated: true},
	{ID: "pochacco_orelhas", Animated: true},
	{ID: "princesa_tiana", Animated: true},
	{ID: "princesa_rapunzel", Animated: true},
	{ID: "princesa_branca_neve", Animated: true},
	{ID: "princesa_ariel", Animated: true},
	{ID: "princesa_bela", Animated: true},
	{ID: "barbie_glam", Animated: true},
	{ID: "laco_coquette", Animated: true},
	{ID: "morango_doce", Animated: true},
	{ID: "algodao_doce", Animated: true},
	{ID: "coracao_cristal", Animated: true},
	{ID: "perolas_laco", Animated: true},
	{ID: "coelho_gloss_preto", Animated: true},
	{ID: "coelho_gloss_rosa", Animated: true},
	{ID: "coelho_gloss_branco", Animated: true},

	// 5. Cyberpunk & Tech (12)
	{ID: "hud_neon_rosa", Animated: true},
	{ID: "circuito_ciano", Animated: true},
	{ID: "glitch_rgb", Animated: true},
	{ID: "visor_scifi", Animated: true},
	{ID: "matrix_digital", Animated: true},
	{ID: "radar_holografico", Animated: true},
	{ID: "synthwave_sol", Animated: true},
	{ID: "scanner_laser", Animated: true},
	{ID: "overclock_vermelho", Animated: true},
	{ID: "headset_gamer", Animated: false},
	{ID: "pixel_cyber", Animated: false},
	{ID: "terminal_verde", Animated: false},

	// 7. Fantasia & Místico (12)
	{ID: "asas_anjo", Animated: true},
	{ID: "asas_sombrias", Animated: true},
	{ID: "coroa_real", Animated: true},
	{ID: "halo_dourado", Animated: true},
	{ID: "runas_arcanas", Animated: true},
	{ID: "lua_estrelas", Animated: true},
	{ID: "dragao_oriental", Animated: true},
	{ID: "fenix_flamejante", Animated: true},
	{ID: "portao_celestial", Animated: true},
	{ID: "espadas_cruzadas", Animated: false},
	{ID: "cajado_cristal", Animated: false},
	{ID: "constelacao_azul", Animated: false},

	// 8. Sombrio & Gótico (12)
	{ID: "caveiras_fumaca", Animated: true},
	{ID: "teia_aranha", Animated: true},
	{ID: "morcegos_noturnos", Animated: true},
	{ID: "olhos_escuridao", Animated: true},
	{ID: "nevoa_fantasma", Animated: true},
	{ID: "lua_de_sangue", Animated: true},
	{ID: "centopeia_neon", Animated: true},
	{ID: "espinhos_escarlate", Animated: true},
	{ID: "laminas_goticas", Animated: true},
	{ID: "correntes_prata", Animated: false},
	{ID: "chifres_sombrios", Animated: false},
	{ID: "rosas_negras", Animated: false},

	// 9. Anime & Pop (12)
	{ID: "espirito_azul", Animated: true},
	{ID: "aura_dourada_batalha", Animated: true},
	{ID: "petalas_batalha", Animated: true},
	{ID: "linhas_velocidade", Animated: true},
	{ID: "estrelas_kawaii", Animated: true},
	{ID: "coracoes_flutuantes", Animated: true},
	{ID: "brilho_idol", Animated: true},
	{ID: "selo_magico", Animated: true},
	{ID: "corte_katana", Animated: true},
	{ID: "mascara_kitsune", Animated: false},
	{ID: "shuriken_kunai", Animated: true},
	{ID: "bandana_ninja", Animated: false},

	// 10. Retrô & Pixel Art (11)
	{ID: "moldura_8bit_dourada", Animated: true},
	{ID: "coracoes_pixel", Animated: true},
	{ID: "coracoes_pixel_rosa", Animated: true},
	{ID: "moedas_arcade", Animated: true},
	{ID: "fogo_pixel", Animated: true},
	{ID: "tv_glitch", Animated: true},
	{ID: "estrelas_16bit", Animated: true},
	{ID: "nuvem_pixel", Animated: false},
	{ID: "espada_rpg", Animated: false},
	{ID: "fita_vhs", Animated: false},
	{ID: "controle_retro", Animated: false},

	// 11. Minimalista & Elegante (10)
	{ID: "gradiente_aurora", Animated: true},
	{ID: "brilho_sutil", Animated: true},
	{ID: "confete_festivo", Animated: true},
	{ID: "estrelinhas_delicadas", Animated: true},
	{ID: "anel_dourado", Animated: false},
	{ID: "anel_prata", Animated: false},
	{ID: "perolas", Animated: false},
	{ID: "diamantes", Animated: false},
	{ID: "borda_cristal", Animated: false},
	{ID: "gradiente_por_do_sol", Animated: false},

	// 12. Lendas dos Animes (12)
	{ID: "luffy_chapeu_palha", Animated: true},
	{ID: "naruto_nove_caudas", Animated: true},
	{ID: "zoro_tres_espadas", Animated: true},
	{ID: "sasuke_relampago", Animated: true},
	{ID: "ichigo_lua_negra", Animated: true},
	{ID: "goku_super_aura", Animated: true},
	{ID: "gojo_vazio_roxo", Animated: true},
	{ID: "tanjiro_onda_agua", Animated: true},
	{ID: "jojo_ameacador", Animated: true},
	{ID: "alquimista_circulo", Animated: true},
	{ID: "anime_raiva", Animated: true},
	{ID: "anime_timido", Animated: true},
	{ID: "naruto_cabelo", Animated: true},
	{ID: "goku_cabelo_ssj", Animated: true},
	{ID: "goku_cabelo_base", Animated: false},
	{ID: "akatsuki_nuvens", Animated: true},
	{ID: "sharingan_anel", Animated: true},
	{ID: "luffy_gear5", Animated: true},
	{ID: "chopper_chapeu", Animated: true},
	{ID: "law_chapeu", Animated: true},
	{ID: "ace_chapeu", Animated: true},
	{ID: "gojo_venda", Animated: true},
	{ID: "sukuna_marcas", Animated: true},
	{ID: "tanjiro_brincos", Animated: true},
	{ID: "nezuko_bambu", Animated: true},
	{ID: "zenitsu_trovao", Animated: true},
	{ID: "pikachu_orelhas", Animated: true},
	{ID: "eva_unidade01", Animated: true},
	{ID: "sailor_tiara", Animated: true},
	{ID: "dragon_esferas", Animated: true},
	{ID: "sanji_diable", Animated: true},
	{ID: "frieren_cajado", Animated: true},
	{ID: "rengoku_chamas", Animated: true},
	{ID: "kakashi_anbu", Animated: true},
	{ID: "levi_tropa", Animated: true},
	{ID: "denji_serra", Animated: true},
	{ID: "killua_relampago", Animated: true},
	{ID: "jotaro_corrente", Animated: true},
	{ID: "shinobu_borboleta", Animated: true},
	{ID: "guts_marca", Animated: true},
	{ID: "edward_alquimista", Animated: true},
	{ID: "saitama_heroi", Animated: true},
	{ID: "pokemon_charizard", Animated: true},
	{ID: "pokemon_squirtle", Animated: true},
	{ID: "pokemon_bulbasaur", Animated: true},
	{ID: "pokemon_gengar", Animated: true},
	{ID: "pokemon_eevee", Animated: true},

	// 12. Cultura Japonesa (12)
	{ID: "portal_torii", Animated: true},
	{ID: "onda_kanagawa", Animated: true},
	{ID: "lanternas_chochin", Animated: true},
	{ID: "maneki_neko", Animated: true},
	{ID: "daruma_sorte", Animated: false},
	{ID: "leque_sensu", Animated: true},
	{ID: "carpas_koi", Animated: true},
	{ID: "ramen_tigela", Animated: true},
	{ID: "onigiri_fofo", Animated: false},
	{ID: "guarda_chuva_wagasa", Animated: true},
	{ID: "origami_tsuru", Animated: true},
	{ID: "mascara_oni", Animated: true},
	{ID: "elo_ferro", Animated: false},
	{ID: "elo_bronze", Animated: false},
	{ID: "elo_prata", Animated: false},
	{ID: "elo_ouro", Animated: true},
	{ID: "elo_platina", Animated: true},
	{ID: "elo_esmeralda", Animated: true},
	{ID: "elo_diamante", Animated: true},
	{ID: "elo_mestre", Animated: true},
	{ID: "elo_grao_mestre", Animated: true},
	{ID: "elo_desafiante", Animated: true},
	{ID: "brasao_imperio_rubro", Animated: true},
	{ID: "brasao_vazio_crescente", Animated: true},
	{ID: "brasao_lamina_cosmica", Animated: true},
	{ID: "brasao_kraken_abissal", Animated: true},
	{ID: "brasao_nevoa_arruinada", Animated: true},
	{ID: "brasao_forja_solar", Animated: true},
	{ID: "brasao_eclipse_lunar", Animated: true},
	{ID: "brasao_draconico_fogo", Animated: true},
	{ID: "brasao_serpente_abismo", Animated: true},
	{ID: "brasao_espectro_gelo", Animated: true},
	{ID: "brasao_hextech", Animated: true},
	{ID: "brasao_quimtech", Animated: true},
	{ID: "brasao_celestial_estrela", Animated: true},
	{ID: "brasao_rosa_cristal", Animated: true},
	{ID: "brasao_vazio_escarlate", Animated: true},
	{ID: "brasao_samurai_jade", Animated: true},
	{ID: "brasao_valquiria_luz", Animated: true},
	{ID: "brasao_corvo_sombrio", Animated: true},
	{ID: "brasao_tempestade_ouro", Animated: true},
	{ID: "brasao_aco_runico", Animated: false},
	// 15. Natal (8)
	{ID: "natal_gorro", Animated: true},
	{ID: "natal_guirlanda", Animated: false},
	{ID: "natal_pisca_pisca", Animated: true},
	{ID: "natal_bengala_doce", Animated: false},
	{ID: "natal_flocos", Animated: true},
	{ID: "natal_rena", Animated: true},
	{ID: "natal_bolas", Animated: true},
	{ID: "natal_laco", Animated: true},
}

var (
	presetByID     map[string]Preset
	staticInList   string
	animatedInList string
)

func init() {
	presetByID = make(map[string]Preset, len(Presets))
	var statics, animated []string
	for _, p := range Presets {
		presetByID[p.ID] = p
		if p.Animated {
			animated = append(animated, "'"+p.ID+"'")
		} else {
			statics = append(statics, "'"+p.ID+"'")
		}
	}
	staticInList = strings.Join(statics, ", ")
	animatedInList = strings.Join(animated, ", ")
}

// LookupDecoration devolve o preset se o ID existir no catálogo.
func LookupDecoration(id string) (Preset, bool) {
	p, ok := presetByID[id]
	return p, ok
}

// ValidDecoration diz se o ID existe no catálogo de molduras.
func ValidDecoration(id string) bool {
	_, ok := presetByID[id]
	return ok
}

// ValidMemberDecoration aceita "none" (desligada no servidor) ou um preset válido.
func ValidMemberDecoration(id string) bool {
	return id == DecorationNone || ValidDecoration(id)
}

// DecorationID limpa o ID guardado (vazio, "none" ou inválido vira nil).
func DecorationID(id *string) *string {
	if id == nil || !ValidDecoration(*id) {
		return nil
	}
	v := *id
	return &v
}

// DecorationURL deriva a URL pública da moldura a partir do ID do preset.
// Animadas ganham prefixo "a_" para ativar a camada /static nas listas.
func DecorationURL(id *string) *string {
	if id == nil {
		return nil
	}
	p, ok := presetByID[*id]
	if !ok {
		return nil
	}
	name := p.ID
	if p.Animated {
		name = "a_" + p.ID
	}
	url := fmt.Sprintf("/api/decorations/%s?v=%s", name, DecorationVersion)
	return &url
}

// DecorationURLExpr monta a expressão SQL que converte a coluna/expressão de
// preset_id na URL pública da moldura (NULL quando ausente, "none" ou inválido).
func DecorationURLExpr(expr string) string {
	return fmt.Sprintf(
		`CASE WHEN (%[1]s) IN (%[2]s) THEN '/api/decorations/' || (%[1]s) || '?v=%[4]s' WHEN (%[1]s) IN (%[3]s) THEN '/api/decorations/a_' || (%[1]s) || '?v=%[4]s' END`,
		expr, staticInList, animatedInList, DecorationVersion,
	)
}
