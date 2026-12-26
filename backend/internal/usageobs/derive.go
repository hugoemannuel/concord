package usageobs

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

// derivation conta, num dia, o uso de funções que o banco já guarda. sql devolve
// (feature, user_id, times) entre $1 e $2 e só olha quem, quando e de que tipo:
// nunca o texto, o nome do arquivo ou com quem.
type derivation struct {
	name     string
	features []string
	sql      string
}

// derivations: uma leitura por tabela, sempre pela data (índice) e de um dia só.
var derivations = []derivation{
	{
		name: "mensagens",
		features: []string{"mensagem_canal", "mensagem_topico", "mensagem_forum", "mensagem_direta", "mensagem_grupo",
			"encaminhar", "enquete", "ler_em_voz_alta", "resposta", "figurinha", "gif"},
		// Encaminhada, enquete e /tts contam como a função delas, não como mensagem
		// comum; o que veio dentro de uma encaminhada não é uso de quem encaminhou.
		sql: `SELECT f.feature, m.author_id, count(*)
			FROM messages m
			LEFT JOIN channels c ON c.id = m.channel_id
			LEFT JOIN channels parent ON parent.id = c.parent_id
			LEFT JOIN conversations v ON v.id = m.conversation_id
			LEFT JOIN polls q ON q.message_id = m.id
			CROSS JOIN LATERAL (VALUES
				(CASE
					WHEN m.forwarded_from IS NOT NULL THEN 'encaminhar'
					WHEN q.message_id IS NOT NULL THEN 'enquete'
					WHEN m.tts THEN 'ler_em_voz_alta'
					WHEN parent.type = 'forum' THEN 'mensagem_forum'
					WHEN c.parent_id IS NOT NULL THEN 'mensagem_topico'
					WHEN v.type = 'group' THEN 'mensagem_grupo'
					WHEN v.type = 'dm' THEN 'mensagem_direta'
					ELSE 'mensagem_canal'
				END, TRUE),
				('resposta', m.reply_to_id IS NOT NULL),
				('figurinha', m.forwarded_from IS NULL AND (m.sticker_id IS NOT NULL OR m.deleted_sticker_name IS NOT NULL)),
				('gif', m.forwarded_from IS NULL AND m.gif_url IS NOT NULL)
			) AS f (feature, used)
			WHERE m.created_at >= $1 AND m.created_at < $2 AND f.used
				AND m.system_kind IS NULL AND m.call_invite IS NULL
			GROUP BY 1, 2`,
	},
	{
		name:     "anexos",
		features: []string{"arquivo", "mensagem_de_voz", "visualizacao_unica"},
		sql: `SELECT CASE WHEN a.view_once THEN 'visualizacao_unica' WHEN a.kind = 'audio' THEN 'mensagem_de_voz' ELSE 'arquivo' END,
				m.author_id, count(DISTINCT m.id)
			FROM messages m
			JOIN message_attachments a ON a.message_id = m.id
			WHERE m.created_at >= $1 AND m.created_at < $2 AND m.system_kind IS NULL AND m.forwarded_from IS NULL
			GROUP BY 1, 2`,
	},
	{
		name:     "reações",
		features: []string{"reacao", "super_reacao"},
		sql: `SELECT CASE WHEN super THEN 'super_reacao' ELSE 'reacao' END, user_id, count(*)
			FROM message_reactions WHERE created_at >= $1 AND created_at < $2 GROUP BY 1, 2`,
	},
	{
		name:     "chamadas",
		features: []string{"chamada_canal", "chamada_direta", "chamada_grupo"},
		sql: `SELECT CASE c.type WHEN 'dm' THEN 'chamada_direta' WHEN 'group' THEN 'chamada_grupo' ELSE 'chamada_canal' END,
				p.user_id, count(*)
			FROM call_participants p JOIN calls c ON c.id = p.call_id
			WHERE p.joined_at >= $1 AND p.joined_at < $2 GROUP BY 1, 2`,
	},
	{
		name:     "lives",
		features: []string{"transmitir_live", "assistir_live"},
		sql: `SELECT CASE kind WHEN 'transmite' THEN 'transmitir_live' ELSE 'assistir_live' END, user_id, count(*)
			FROM live_sessions
			WHERE started_at >= $1 AND started_at < $2 AND kind IN ('transmite', 'assiste') GROUP BY 1, 2`,
	},
	{name: "votos em enquete", features: []string{"voto_enquete"},
		sql: `SELECT 'voto_enquete', user_id, count(DISTINCT message_id) FROM poll_votes
			WHERE voted_at >= $1 AND voted_at < $2 GROUP BY user_id`},
	{name: "mensagens favoritas", features: []string{"mensagem_favorita"},
		sql: rowsPerPerson("mensagem_favorita", "message_favorites", "user_id", "created_at")},
	{name: "palpites", features: []string{"palpite_aposta"},
		sql: rowsPerPerson("palpite_aposta", "palpite_apostas", "user_id", "criado_em")},
	{name: "amizades", features: []string{"pedir_amizade"},
		sql: rowsPerPerson("pedir_amizade", "friendships", "requester_id", "created_at")},
	{name: "servidores", features: []string{"criar_servidor"},
		sql: rowsPerPerson("criar_servidor", "servers", "owner_id", "created_at")},
	{name: "eventos", features: []string{"criar_evento"},
		sql: rowsPerPerson("criar_evento", "server_events", "created_by", "created_at")},
	{name: "presença em evento", features: []string{"responder_evento"},
		sql: rowsPerPerson("responder_evento", "event_rsvps", "user_id", "updated_at")},
	{name: "partidas", features: []string{"salinhas_em_jogo"},
		sql: `SELECT 'salinhas_em_jogo', user_id, count(*) FROM (
				SELECT created_by AS user_id, created_at AS at FROM sej_matches
				UNION ALL SELECT user_id, claimed_at FROM sej_seats
			) s WHERE at >= $1 AND at < $2 AND user_id IS NOT NULL GROUP BY user_id`},
	{name: "propostas", features: []string{"proposta"},
		sql: rowsPerPerson("proposta", "proposals", "author_id", "created_at")},
	{name: "votos em proposta", features: []string{"voto_proposta"},
		sql: rowsPerPerson("voto_proposta", "proposal_votes", "user_id", "created_at")},
}

// rowsPerPerson: uma linha da tabela é um uso.
func rowsPerPerson(feature, table, person, at string) string {
	return fmt.Sprintf(`SELECT '%s', %s, count(*) FROM %s WHERE %s >= $1 AND %s < $2 AND %s IS NOT NULL GROUP BY 2`,
		feature, person, table, at, at, person)
}

// derive passa um dia do banco para usage_people. Refazer o dia dá o mesmo
// resultado: a contagem substitui a anterior, não soma.
func derive(ctx context.Context, tx pgx.Tx, day time.Time) error {
	start, end := bounds(day)
	for _, d := range derivations {
		_, err := tx.Exec(ctx, `INSERT INTO usage_people (day, feature, user_id, times)
			SELECT $3::date, d.feature, p.id, d.times
			FROM (`+d.sql+`) AS d (feature, user_id, times)
			JOIN `+people+` p ON p.id = d.user_id
			ON CONFLICT (day, feature, user_id) DO UPDATE SET times = EXCLUDED.times`, start, end, day)
		if err != nil {
			return fmt.Errorf("contar %s: %w", d.name, err)
		}
	}
	return nil
}
