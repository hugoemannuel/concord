package agenda

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/message"

	"github.com/jackc/pgx/v5"
)

const scheduledColumns = `t.id::text, t.user_id::text, t.channel_id::text, t.conversation_id::text, t.content,
	t.reply_to_id::text, t.mention_role_ids, t.send_at, t.status, t.fail_reason, t.seen_at`

func (m *Scheduled) fields() []any {
	return []any{&m.ID, &m.userID, &m.ChannelID, &m.ConversationID, &m.Content,
		&m.ReplyToID, &m.MentionRoleIDs, &m.SendAt, &m.Status, &m.FailReason, &m.SeenAt}
}

func scanScheduled(row pgx.CollectableRow) (Scheduled, error) {
	var m Scheduled
	err := row.Scan(m.fields()...)
	return m, err
}

// listLimit: teto da lista. Os pendentes (que têm limite próprio, menor) sempre
// entram; o que sobra é do mais novo para o mais antigo.
const listLimit = 200

// ListScheduled: as agendadas da pessoa, na ordem em que saem, com o nome da
// sala (quem confere se ela ainda a vê é o serviço).
func (r *Repository) ListScheduled(ctx context.Context, userID string) ([]Scheduled, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+scheduledColumns+`,
			COALESCE(c.server_id::text, ''), COALESCE(s.name, ''), COALESCE(c.name, ''),
			COALESCE(cv.type, ''), COALESCE(cv.name, ''),
			COALESCE(ou.id::text, ''), COALESCE(ou.username, ''), COALESCE(ou.display_name, ''), ou.avatar_url
		FROM (SELECT * FROM scheduled_messages WHERE user_id = $1
			ORDER BY status = 'failed', send_at DESC LIMIT $2) t
		LEFT JOIN channels c ON c.id = t.channel_id
		LEFT JOIN servers s ON s.id = c.server_id
		LEFT JOIN conversations cv ON cv.id = t.conversation_id
		LEFT JOIN users ou ON cv.type = 'dm'
			AND ou.id = CASE WHEN cv.user_a_id = t.user_id THEN cv.user_b_id ELSE cv.user_a_id END
		ORDER BY t.send_at, t.id`, userID, listLimit)
	return collect(rows, err, scanWithOrigin)
}

func scanWithOrigin(row pgx.CollectableRow) (Scheduled, error) {
	var m Scheduled
	var o message.FavoriteOrigin
	var other message.Author
	err := row.Scan(append(m.fields(), &o.ServerID, &o.ServerName, &o.ChannelName,
		&o.ConversationType, &o.ConversationName,
		&other.ID, &other.Username, &other.DisplayName, &other.AvatarURL)...)
	if err != nil {
		return Scheduled{}, err
	}
	if other.ID != "" {
		o.DMUser = &other
	}
	m.Origin = &o
	return m, nil
}

// FindScheduled: a agendada, se for desta pessoa.
func (r *Repository) FindScheduled(ctx context.Context, userID, id string) (*Scheduled, error) {
	rows, err := r.db.Query(ctx, `SELECT `+scheduledColumns+` FROM scheduled_messages t WHERE t.id = $1 AND t.user_id = $2`, id, userID)
	return one(collect(rows, err, scanScheduled))
}

// one: a única linha, ou ErrNotFound.
func one(list []Scheduled, err error) (*Scheduled, error) {
	if err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, ErrNotFound
	}
	return &list[0], nil
}

// InsertScheduled grava a agendada; com max pendentes dá ErrFull.
func (r *Repository) InsertScheduled(ctx context.Context, m Scheduled, max int) error {
	ok, err := r.affected(ctx, `
		INSERT INTO scheduled_messages (id, user_id, channel_id, conversation_id, content, reply_to_id, mention_role_ids, send_at)
		SELECT $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::text, $6::uuid, $7::text[], $8::timestamptz
		WHERE (SELECT COUNT(*) FROM scheduled_messages WHERE user_id = $2::uuid AND status <> 'failed') < $9::int`,
		m.ID, m.userID, m.ChannelID, m.ConversationID, m.Content, m.ReplyToID, m.MentionRoleIDs, m.SendAt, max)
	if err == nil && !ok {
		return ErrFull
	}
	return err
}

// EditScheduled troca só o texto (a que falhou continua como está).
func (r *Repository) EditScheduled(ctx context.Context, userID, id, content string) (bool, error) {
	return r.affected(ctx, `
		UPDATE scheduled_messages SET content = $3
		WHERE id = $1 AND user_id = $2 AND status <> 'sending'`, id, userID, content)
}

// RescheduleScheduled troca o horário e o texto; a que falhou volta a ficar
// pendente, se couber no limite.
func (r *Repository) RescheduleScheduled(ctx context.Context, userID, id, content string, at time.Time, max int) (bool, error) {
	return r.affected(ctx, `
		UPDATE scheduled_messages SET content = $3, send_at = $4, status = 'pending',
			fail_reason = NULL, failed_at = NULL, pushed_at = NULL, seen_at = NULL, claimed_at = NULL
		WHERE id = $1 AND user_id = $2 AND status <> 'sending'
		  AND (SELECT COUNT(*) FROM scheduled_messages o WHERE o.user_id = $2 AND o.status <> 'failed' AND o.id <> $1) < $5::int`,
		id, userID, content, at, max)
}

// DeleteScheduled apaga a agendada (a que está saindo agora, não).
func (r *Repository) DeleteScheduled(ctx context.Context, userID, id string) (bool, error) {
	return r.affected(ctx, `DELETE FROM scheduled_messages WHERE id = $1 AND user_id = $2 AND status <> 'sending'`, id, userID)
}

// ClaimDue reserva as que chegaram na hora e as que ficaram reservadas desde
// antes de expired (o servidor caiu no meio). SKIP LOCKED: dois processos nunca
// reservam a mesma. A de conta suspensa espera: se a suspensão cair tarde demais,
// ela vira falha por atraso.
func (r *Repository) ClaimDue(ctx context.Context, now, expired time.Time, limit int) ([]Scheduled, error) {
	rows, err := r.db.Query(ctx, `
		UPDATE scheduled_messages t SET status = 'sending', claimed_at = $1
		WHERE t.id IN (
			SELECT t.id FROM scheduled_messages t
			WHERE ((t.status = 'pending' AND t.send_at <= $1) OR (t.status = 'sending' AND t.claimed_at <= $2))
			  AND `+notSuspended+`
			ORDER BY t.send_at LIMIT $3 FOR UPDATE SKIP LOCKED)
		RETURNING `+scheduledColumns, now, expired, limit)
	return collect(rows, err, scanScheduled)
}

// ClaimOne reserva uma para "enviar agora" e a devolve como era antes. O
// horário vira agora: se o servidor cair no meio, a rodada seguinte ainda envia.
func (r *Repository) ClaimOne(ctx context.Context, userID, id string, now time.Time) (*Scheduled, error) {
	rows, err := r.db.Query(ctx, `
		WITH t AS (SELECT * FROM scheduled_messages WHERE id = $1 AND user_id = $2 AND status <> 'sending' FOR UPDATE),
		claimed AS (UPDATE scheduled_messages m SET status = 'sending', claimed_at = $3, send_at = $3 FROM t WHERE m.id = t.id)
		SELECT `+scheduledColumns+` FROM t`, id, userID, now)
	return one(collect(rows, err, scanScheduled))
}

// Release desfaz a reserva de ClaimOne: a linha volta a ser como era (sem a
// resposta, se a mensagem respondida sumiu).
func (r *Repository) Release(ctx context.Context, m Scheduled, dropReply bool) error {
	_, err := r.db.Exec(ctx, `
		UPDATE scheduled_messages SET status = $2, send_at = $3, claimed_at = NULL,
			reply_to_id = CASE WHEN $4 THEN NULL ELSE reply_to_id END
		WHERE id = $1 AND status = 'sending'`, m.ID, m.Status, m.SendAt, dropReply)
	return err
}

// Finish apaga a que saiu.
func (r *Repository) Finish(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM scheduled_messages WHERE id = $1 AND status = 'sending'`, id)
	return err
}

// Fail guarda o texto que não saiu, com o motivo. Sem a mensagem respondida,
// reagendar envia sem a resposta.
func (r *Repository) Fail(ctx context.Context, id, reason string, now time.Time) error {
	_, err := r.db.Exec(ctx, `
		UPDATE scheduled_messages SET status = 'failed', fail_reason = $2::text, failed_at = $3, claimed_at = NULL,
			reply_to_id = CASE WHEN $2::text = '`+ReasonReplyGone+`' THEN NULL ELSE reply_to_id END
		WHERE id = $1 AND status = 'sending'`, id, reason, now)
	return err
}

// ClaimFailNotices reserva os avisos de falha que ainda não foram para o
// celular de quem não está em Não perturbe.
func (r *Repository) ClaimFailNotices(ctx context.Context, now time.Time, limit int) ([]Scheduled, error) {
	rows, err := r.db.Query(ctx, `
		UPDATE scheduled_messages t SET pushed_at = $1
		WHERE t.id IN (
			SELECT t.id FROM scheduled_messages t
			WHERE t.status = 'failed' AND t.pushed_at IS NULL AND t.seen_at IS NULL AND `+canBeNotified+`
			ORDER BY t.failed_at LIMIT $2 FOR UPDATE SKIP LOCKED)
		RETURNING `+scheduledColumns, now, limit)
	return collect(rows, err, scanScheduled)
}

// SeeScheduled marca como vistas as que falharam; true = havia alguma nova.
func (r *Repository) SeeScheduled(ctx context.Context, userID string, now time.Time) (bool, error) {
	return r.affected(ctx, `
		UPDATE scheduled_messages SET seen_at = $2
		WHERE user_id = $1 AND status = 'failed' AND seen_at IS NULL`, userID, now)
}

// missing: por que a linha não mudou (não existe ou está saindo agora).
func (r *Repository) missing(ctx context.Context, userID, id string) error {
	m, err := r.FindScheduled(ctx, userID, id)
	switch {
	case err != nil:
		return err
	case m.Status == StatusSending:
		return ErrSending
	}
	return ErrFull
}
