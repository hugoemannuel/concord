package usageobs

// Source: de onde sai a contagem de uma função.
type Source string

const (
	// FromDB: o banco já guarda (o fechamento do dia conta).
	FromDB Source = "banco"
	// FromServer: a pessoa passa pelo servidor (rota da API ou evento de call).
	FromServer Source = "servidor"
	// FromApp: só o app sabe; o POST /obs/usage traz.
	FromApp Source = "app"
	// Unmeasured: existe, mas ninguém conta. Está na lista para o painel dizer
	// "ainda não medimos" em vez de sumir com ela.
	Unmeasured Source = "nenhuma"
)

// Feature é uma função do app. Os nomes que as pessoas leem ficam no painel
// (frontend, features/usage/lib/usageCopy.ts).
type Feature struct {
	Key    string
	Source Source
	// Limited: só aparece para parte das pessoas (cargo, sistema, prévia, época).
	Limited bool
	// Since: quando a função saiu (AAAA-MM-DD), só para as novas.
	Since string
	// Android: o app do Android também conta (só vale para FromApp).
	Android bool
	// History: de quantos dias para trás a origem tem dados (0 = todos).
	History int
}

// catalog é a lista fechada: nome fora dela é recusado no POST e nunca é gravado.
var catalog = []Feature{
	// Mensagens
	{Key: "mensagem_canal", Source: FromDB},
	{Key: "mensagem_direta", Source: FromDB},
	{Key: "mensagem_grupo", Source: FromDB},
	{Key: "mensagem_topico", Source: FromDB, Since: "2026-12-21"},
	{Key: "mensagem_forum", Source: FromDB, Since: "2026-12-21", Limited: true},
	{Key: "resposta", Source: FromDB},
	{Key: "reacao", Source: FromDB},
	{Key: "super_reacao", Source: FromDB, Since: "2026-12-21"},
	{Key: "figurinha", Source: FromDB},
	{Key: "gif", Source: FromDB},
	{Key: "arquivo", Source: FromDB},
	{Key: "mensagem_de_voz", Source: FromDB},
	{Key: "visualizacao_unica", Source: FromDB},
	{Key: "encaminhar", Source: FromDB},
	{Key: "ler_em_voz_alta", Source: FromDB},
	{Key: "enquete", Source: FromDB},
	{Key: "voto_enquete", Source: FromDB},
	{Key: "mensagem_favorita", Source: FromDB},
	{Key: "editar_mensagem", Source: FromServer},
	{Key: "fixar_mensagem", Source: FromServer, Limited: true},
	{Key: "busca", Source: FromServer},
	{Key: "agendar_mensagem", Source: FromServer, Since: "2026-12-21"},
	{Key: "lembrete", Source: FromServer, Since: "2026-12-21"},
	{Key: "estilo_digitando", Source: FromServer, Since: "2026-12-21"},

	// Chamadas e lives
	{Key: "chamada_canal", Source: FromDB},
	{Key: "chamada_direta", Source: FromDB},
	{Key: "chamada_grupo", Source: FromDB},
	{Key: "transmitir_live", Source: FromDB, History: liveHistoryDays},
	{Key: "assistir_live", Source: FromDB, History: liveHistoryDays},
	{Key: "palpite_aposta", Source: FromDB, Since: "2026-12-03", Limited: true},
	{Key: "mesa_de_sons", Source: FromServer},
	{Key: "atividade", Source: FromServer},
	{Key: "desenho_na_live", Source: FromServer},
	{Key: "musica", Source: FromServer},
	{Key: "castigo", Source: FromServer},
	{Key: "convite_visitante", Source: FromServer, Limited: true},
	{Key: "camera", Source: FromApp, Android: true},
	{Key: "fundo_da_camera", Source: FromApp},
	{Key: "reducao_de_ruido", Source: FromApp},
	{Key: "apertar_para_falar", Source: FromApp, Since: "2026-12-21"},
	{Key: "overlay", Source: FromApp, Limited: true},
	{Key: "live_flutuante", Source: FromApp},

	// Pessoas e servidores
	{Key: "pedir_amizade", Source: FromDB},
	{Key: "criar_servidor", Source: FromDB},
	{Key: "entrar_servidor", Source: FromServer},
	{Key: "link_de_convite", Source: FromServer, Limited: true, Since: "2026-12-21"},
	{Key: "cargos", Source: FromServer, Limited: true},
	{Key: "emoji_e_figurinha_nova", Source: FromServer, Limited: true},
	{Key: "boas_vindas", Source: FromServer, Limited: true, Since: "2026-12-21"},
	{Key: "criar_evento", Source: FromDB, Limited: true},
	{Key: "responder_evento", Source: FromDB},
	{Key: "salinhas_em_jogo", Source: FromDB, Since: "2026-12-18"},
	{Key: "estatisticas_servidor", Source: FromServer, Limited: true, Since: "2026-12-21"},
	{Key: "ranking_servidores", Source: FromServer, Since: "2026-12-10"},
	{Key: "silenciar_avisos", Source: FromServer},
	{Key: "anotacao_pessoal", Source: FromServer, Since: "2026-12-21"},
	{Key: "apelido_de_amigo", Source: FromServer, Since: "2026-12-21"},
	{Key: "ver_perfil", Source: FromApp},
	{Key: "troca_rapida", Source: FromApp},

	// Personalização
	{Key: "editar_perfil", Source: FromServer},
	{Key: "perfil_do_servidor", Source: FromServer},
	{Key: "enfeite_de_avatar", Source: FromServer},
	{Key: "plaquinha", Source: FromServer},
	{Key: "perfis_salvos", Source: FromServer},
	{Key: "copiar_perfil", Source: FromServer, Since: "2026-12-27"},
	{Key: "etiqueta_do_servidor", Source: FromServer},
	{Key: "sons_do_app", Source: FromServer},
	{Key: "som_de_entrada", Source: FromServer},
	{Key: "musica_na_nota", Source: FromServer, Since: "2026-12-31"},
	{Key: "tema", Source: FromApp, Android: true},
	{Key: "tema_proprio", Source: FromApp, Android: true},
	{Key: "icone_do_app", Source: FromApp, Limited: true, Since: "2026-12-21"},

	// Bots, plugins e extras
	{Key: "comando_de_bot", Source: FromServer, Since: "2026-12-24"},
	{Key: "instalar_bot", Source: FromServer, Limited: true, Since: "2026-12-24"},
	{Key: "criar_bot", Source: FromServer, Since: "2026-12-24"},
	{Key: "webhook", Source: FromServer, Limited: true, Since: "2026-12-24"},
	{Key: "chave_de_api", Source: FromServer, Since: "2026-12-24"},
	{Key: "abrir_plugin", Source: FromApp},
	{Key: "instalar_plugin", Source: FromServer, Limited: true},
	{Key: "criar_plugin", Source: FromServer},
	{Key: "mostrar_jogo", Source: FromApp, Limited: true},
	{Key: "mostrar_musica", Source: FromApp, Limited: true},
	{Key: "retrospectiva", Source: FromApp, Android: true, Limited: true, Since: "2026-12-23"},
	{Key: "proposta", Source: FromDB},
	{Key: "voto_proposta", Source: FromDB},

	// Ainda sem contagem
	{Key: "volume_por_pessoa", Source: Unmeasured},
	{Key: "atalhos_de_teclado", Source: Unmeasured, Limited: true},
	{Key: "corretor_ortografico", Source: Unmeasured, Limited: true},
	{Key: "abrir_notificacao", Source: Unmeasured},
	{Key: "previa_de_link", Source: Unmeasured},
}

// liveHistoryDays: live_sessions guarda 14 dias (liveobs).
const liveHistoryDays = 13

var byKey = indexCatalog()

func indexCatalog() map[string]Feature {
	m := make(map[string]Feature, len(catalog))
	for _, f := range catalog {
		m[f.Key] = f
	}
	return m
}

// fromApp: o app pode mandar esta função.
func fromApp(key string) bool { return byKey[key].Source == FromApp }
