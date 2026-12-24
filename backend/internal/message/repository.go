package message

import (
	"context"

	"gin-quickstart/backend/internal/memberprofile"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func MessageRepository(db *pgxpool.Pool) *Repository {
	return &Repository{
		db: db,
	}
}

// messageColumns: o nome e a foto que o webhook pediu na mensagem vêm no lugar dos
// do autor, então o app antigo também os mostra.
var messageColumns = `
	m.id,
	m.author_id,
	u.username,
	COALESCE(m.author_name, u.display_name),
	COALESCE(m.author_avatar_url, ` + memberprofile.AvatarExpr("smp", "u") + `),
	` + memberprofile.NameStyleExpr("smp", "u") + `,
	` + memberprofile.DecorationExpr("smp", "u") + `,
	m.channel_id,
	m.conversation_id,
	m.reply_to_id,
	m.content,
	m.system_kind,
	m.mention_everyone,
	m.mention_roles,
	m.created_at,
	m.edited_at,
	rm.id,
	rm.author_id,
	ru.username,
	COALESCE(rm.author_name, ru.display_name),
	COALESCE(rm.author_avatar_url, ` + memberprofile.AvatarExpr("rsmp", "ru") + `),
	` + memberprofile.NameStyleExpr("rsmp", "ru") + `,
	` + memberprofile.DecorationExpr("rsmp", "ru") + `,
	rm.content,
	CASE WHEN rm.id IS NULL THEN FALSE
		WHEN rm.channel_id IS NOT NULL AND rm.expires_at IS NOT NULL THEN TRUE
		ELSE (SELECT bool_or(ra.view_once) FROM message_attachments ra WHERE ra.message_id = rm.id) END,
	u.is_bot,
	ru.is_bot,
	CASE WHEN u.bot_kind = 'webhook' THEN m.author_id END,
	m.embeds,
	m.components,
	m.interaction,
	m.content_is_fallback,
	m.suppress_mentions,
	m.sticker_id,
	stk.server_id,
	stk.name,
	stk.content_type,
	m.deleted_sticker_name,
	m.gif_url,
	m.gif_metadata,
	m.forwarded_from,
	m.tts,
	m.tts_voice_channel_id,
	m.call_invite,
	m.embeds_suppressed,
	m.expires_at
`

// messageProfileJoins: o perfil do servidor do autor e de quem foi respondido
// (só em canal de servidor; em DM não acha nada e vale o global). A resposta
// fica no mesmo canal, então o servidor é o mesmo.
const messageProfileJoins = `
	LEFT JOIN channels mch ON mch.id = m.channel_id
	LEFT JOIN server_member_profiles smp ON smp.server_id = mch.server_id AND smp.user_id = m.author_id
	LEFT JOIN server_member_profiles rsmp ON rsmp.server_id = mch.server_id AND rsmp.user_id = rm.author_id
`

const messageFrom = `
	FROM messages m
	JOIN users u ON u.id = m.author_id
	LEFT JOIN messages rm ON rm.id = m.reply_to_id AND (rm.expires_at IS NULL OR rm.expires_at > now())
	LEFT JOIN users ru ON ru.id = rm.author_id
	LEFT JOIN server_stickers stk ON stk.id = m.sticker_id
` + messageProfileJoins

func (r *Repository) Create(ctx context.Context, msg *Message) error {
	if len(msg.Rich.imageIDs()) == 0 {
		return insertMessage(ctx, r.db, msg)
	}
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := insertMessage(ctx, tx, msg); err != nil {
			return err
		}
		return linkImages(ctx, tx, msg.ID, msg.Rich)
	})
}

func (r *Repository) FindByID(ctx context.Context, id string) (*Message, error) {
	msg, err := r.findOne(ctx, id)
	if err != nil {
		return nil, err
	}
	msgs := []Message{*msg}
	if err := r.attachReactions(ctx, msgs); err != nil {
		return nil, err
	}
	return &msgs[0], nil
}

// FindNewByID relê uma mensagem que acabou de ser gravada: sem buscar as
// reações, que ela ainda não pode ter (uma consulta a menos por envio).
func (r *Repository) FindNewByID(ctx context.Context, id string) (*Message, error) {
	return r.findOne(ctx, id)
}

func (r *Repository) findOne(ctx context.Context, id string) (*Message, error) {
	row := r.db.QueryRow(
		ctx,
		`
		SELECT `+messageColumns+`
		`+messageFrom+`
		WHERE m.id = $1 AND `+notExpired+`
		`,
		id,
	)
	msg, err := scanMessageRow(row)
	if err != nil {
		return nil, err
	}
	return &msg, nil
}

// listBeforeCondition é o cursor "before" (id da mensagem mais antiga já
// carregada): tudo que vem antes dela na ordem da lista, (created_at, id).
// Não dá para comparar só o id: é UUID v4, aleatório, e "id menor" trazia
// mensagens novas na página "anterior" (apareciam no topo da conversa) e
// pulava antigas. O id desempata mensagens no mesmo microssegundo.
const listBeforeCondition = `AND (m.created_at, m.id) < (
				SELECT b.created_at, b.id FROM messages b WHERE b.id = $2::uuid
			)`

func (r *Repository) ListByChannel(ctx context.Context, channelID string, limit int, before string) ([]Message, error) {
	var rows pgx.Rows
	var err error

	if before == "" {
		rows, err = r.db.Query(
			ctx,
			`
			SELECT `+messageColumns+`
			`+messageFrom+`
			WHERE m.channel_id = $1 AND `+notExpired+`
			ORDER BY m.created_at DESC, m.id DESC
			LIMIT $2
			`,
			channelID,
			limit,
		)
	} else {
		rows, err = r.db.Query(
			ctx,
			`
			SELECT `+messageColumns+`
			`+messageFrom+`
			WHERE m.channel_id = $1 AND `+notExpired+`
			`+listBeforeCondition+`
			ORDER BY m.created_at DESC, m.id DESC
			LIMIT $3
			`,
			channelID,
			before,
			limit,
		)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages, err := scanMessages(rows)
	if err != nil {
		return nil, err
	}
	if err := r.attachReactions(ctx, messages); err != nil {
		return nil, err
	}
	return messages, nil
}

func (r *Repository) ListByConversation(ctx context.Context, conversationID string, limit int, before string) ([]Message, error) {
	var rows pgx.Rows
	var err error

	if before == "" {
		rows, err = r.db.Query(
			ctx,
			`
			SELECT `+messageColumns+`
			`+messageFrom+`
			WHERE m.conversation_id = $1 AND `+notExpired+`
			ORDER BY m.created_at DESC, m.id DESC
			LIMIT $2
			`,
			conversationID,
			limit,
		)
	} else {
		rows, err = r.db.Query(
			ctx,
			`
			SELECT `+messageColumns+`
			`+messageFrom+`
			WHERE m.conversation_id = $1 AND `+notExpired+`
			`+listBeforeCondition+`
			ORDER BY m.created_at DESC, m.id DESC
			LIMIT $3
			`,
			conversationID,
			before,
			limit,
		)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages, err := scanMessages(rows)
	if err != nil {
		return nil, err
	}
	if err := r.attachReactions(ctx, messages); err != nil {
		return nil, err
	}
	return messages, nil
}

func (r *Repository) Delete(ctx context.Context, id string) error {
	_, err := r.db.Exec(
		ctx,
		`DELETE FROM messages WHERE id = $1`,
		id,
	)
	return err
}
