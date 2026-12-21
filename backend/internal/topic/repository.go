package topic

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/channel"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// SelectSQL lê um Topic (na ordem de Scan); $1 é quem está olhando.
const SelectSQL = `
	SELECT c.id::text, c.server_id::text, t.parent_id::text, c.name, c.created_by::text, t.source_message_id::text,
		t.auto_archive_minutes, ` + channel.TopicArchivedSQL + `, t.locked, t.pinned_at IS NOT NULL, t.message_count,
		(SELECT count(*) FROM topic_members tm WHERE tm.topic_id = t.channel_id),
		ARRAY(SELECT tt.tag_id::text FROM topic_tags tt JOIN forum_tags ft ON ft.id = tt.tag_id WHERE tt.topic_id = t.channel_id ORDER BY ft.position, ft.id),
		t.last_activity_at, t.created_at,
		EXISTS (SELECT 1 FROM topic_members tm WHERE tm.topic_id = t.channel_id AND tm.user_id::text = $1)
	FROM topics t JOIN channels c ON c.id = t.channel_id`

// Scan lê uma linha de SelectSQL.
func Scan(row pgx.CollectableRow) (Topic, error) {
	var t Topic
	var joined bool
	err := row.Scan(&t.ID, &t.ServerID, &t.ParentID, &t.Name, &t.OwnerID, &t.SourceMessageID, &t.AutoArchiveMinutes,
		&t.Archived, &t.Locked, &t.Pinned, &t.MessageCount, &t.MemberCount, &t.TagIDs, &t.LastActivityAt, &t.CreatedAt, &joined)
	t.Joined = &joined
	return t, err
}

func (r *Repository) list(ctx context.Context, tail string, args ...any) ([]Topic, error) {
	rows, err := r.db.Query(ctx, SelectSQL+tail, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, Scan)
}

func (r *Repository) one(ctx context.Context, tail string, args ...any) (*Topic, error) {
	found, err := r.list(ctx, tail, args...)
	if err != nil {
		return nil, err
	}
	if len(found) == 0 {
		return nil, ErrNotFound
	}
	return &found[0], nil
}

// Find: o tópico visto por viewerID.
func (r *Repository) Find(ctx context.Context, viewerID, id string) (*Topic, error) {
	if uuid.Validate(id) != nil {
		return nil, ErrNotFound
	}
	return r.one(ctx, ` WHERE t.channel_id = $2`, viewerID, id)
}

// FindBySource: o tópico que a mensagem abriu.
func (r *Repository) FindBySource(ctx context.Context, viewerID, messageID string) (*Topic, error) {
	return r.one(ctx, ` WHERE t.source_message_id = $2`, viewerID, messageID)
}

// SourceExists: a mensagem está no canal e ainda não venceu.
func (r *Repository) SourceExists(ctx context.Context, parentID, messageID string) (bool, error) {
	if uuid.Validate(messageID) != nil {
		return false, nil
	}
	var ok bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM messages WHERE id = $1 AND channel_id = $2
		AND (expires_at IS NULL OR expires_at > now()))`, messageID, parentID).Scan(&ok)
	return ok, err
}

// ListByParent: uma página do canal, da atividade mais nova para a mais antiga.
func (r *Repository) ListByParent(ctx context.Context, viewerID, parentID string, archived bool, after *Cursor, limit int) ([]Topic, error) {
	at, id := cursorArgs(after)
	return r.list(ctx, `
		WHERE t.parent_id = $2 AND `+channel.TopicArchivedSQL+` = $3
		AND ($4::timestamptz IS NULL OR (t.last_activity_at, t.channel_id) < ($4, $5::uuid))
		ORDER BY t.last_activity_at DESC, t.channel_id DESC LIMIT $6`, viewerID, parentID, archived, at, id, limit)
}

func cursorArgs(after *Cursor) (at, id any) {
	if after == nil {
		return nil, nil
	}
	return after.At, after.ID
}

// ListActive: os ativos de vários canais. Dos fóruns só entram os posts que a
// pessoa segue: a lista completa é a tela do fórum.
func (r *Repository) ListActive(ctx context.Context, viewerID string, parents, forums []string, limit int) ([]Topic, error) {
	return r.list(ctx, `
		WHERE NOT `+channel.TopicArchivedSQL+` AND (t.parent_id = ANY($2::uuid[]) OR (t.parent_id = ANY($3::uuid[])
			AND EXISTS (SELECT 1 FROM topic_members tm WHERE tm.topic_id = t.channel_id AND tm.user_id::text = $1)))
		ORDER BY t.last_activity_at DESC, t.channel_id DESC LIMIT $4`, viewerID, parents, forums, limit)
}

// step é um comando de uma transação.
type step struct {
	sql  string
	args []any
}

// run executa os passos em ordem e devolve quantas linhas o último mexeu.
func run(ctx context.Context, tx pgx.Tx, steps ...step) (affected int64, err error) {
	for _, s := range steps {
		tag, err := tx.Exec(ctx, s.sql, s.args...)
		if err != nil {
			return 0, err
		}
		affected = tag.RowsAffected()
	}
	return affected, nil
}

// errSourceTaken: outra pessoa abriu o tópico da mesma mensagem antes.
var errSourceTaken = errors.New("source message already has a topic")

// Create grava o canal filho, o estado dele, as etiquetas e quem criou como
// participante, tudo ou nada. Devolve o id.
func (r *Repository) Create(ctx context.Context, n NewTopic) (string, error) {
	id := uuid.NewString()
	return id, pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error { return insertTopic(ctx, tx, id, n) })
}

func insertTopic(ctx context.Context, tx pgx.Tx, id string, n NewTopic) error {
	created, err := run(ctx, tx,
		step{`INSERT INTO channels (id, server_id, name, type, parent_id, created_by) VALUES ($1, $2, $3, 'topic', $4, $5)`,
			[]any{id, n.ServerID, n.Name, n.ParentID, n.OwnerID}},
		step{`INSERT INTO topics (channel_id, parent_id, source_message_id, auto_archive_minutes) VALUES ($1, $2, $3, $4)
			ON CONFLICT (source_message_id) WHERE source_message_id IS NOT NULL DO NOTHING`,
			[]any{id, n.ParentID, n.SourceMessageID, n.AutoArchiveMinutes}})
	if err != nil {
		return err
	}
	if created == 0 {
		return errSourceTaken
	}
	_, err = run(ctx, tx, append(tagSteps(id, n.TagIDs),
		step{`INSERT INTO topic_members (topic_id, user_id) VALUES ($1, $2)`, []any{id, n.OwnerID}})...)
	return err
}

// tagSteps troca as etiquetas do post; id que não é do fórum dele é ignorado.
func tagSteps(id string, tagIDs []string) []step {
	return []step{
		{`DELETE FROM topic_tags WHERE topic_id = $1`, []any{id}},
		{`INSERT INTO topic_tags (topic_id, tag_id)
			SELECT $1, ft.id FROM forum_tags ft JOIN topics t ON t.parent_id = ft.channel_id WHERE t.channel_id = $1 AND ft.id::text = ANY($2)`,
			[]any{id, tagIDs}},
	}
}

// Update grava a mudança e devolve se o tópico ficou trancado. Reabrir o
// arquivado conta como atividade, para ele não voltar a arquivar na mesma hora.
// Quem não modera não passa por cima de um fechamento que chegou antes (ErrLocked).
func (r *Repository) Update(ctx context.Context, id string, s stored) (locked bool, err error) {
	steps := []step{{`UPDATE channels SET name = COALESCE($2, name), updated_at = now() WHERE id = $1`, []any{id, s.Name}}}
	if s.TagIDs != nil {
		steps = append(steps, tagSteps(id, *s.TagIDs)...)
	}
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, updateStateSQL, id, s.AutoArchiveMinutes, s.Closed, s.Moderator, s.Pinned).Scan(&locked); err != nil {
			return err
		}
		_, err := run(ctx, tx, steps...)
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return false, ErrLocked
	}
	return locked, err
}

const updateStateSQL = `UPDATE topics t SET
	auto_archive_minutes = COALESCE($2, t.auto_archive_minutes),
	closed_at = CASE WHEN $3::boolean IS NULL THEN t.closed_at WHEN $3 THEN now() END,
	locked = CASE WHEN $3::boolean IS NULL THEN t.locked ELSE $3 AND $4 END,
	last_activity_at = CASE WHEN $3 = FALSE AND ` + channel.TopicArchivedSQL + ` THEN now() ELSE t.last_activity_at END,
	pinned_at = CASE WHEN $5::boolean IS NULL THEN t.pinned_at WHEN $5 THEN COALESCE(t.pinned_at, now()) END
	WHERE t.channel_id = $1 AND ($4::boolean OR NOT t.locked)
	RETURNING t.locked`

// Delete apaga o canal filho; a cascata leva mensagens, participantes e
// etiquetas, e a limpeza horária leva os arquivos dos anexos.
func (r *Repository) Delete(ctx context.Context, id string) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM channels WHERE id = $1 AND type = 'topic'`, id)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return err
}
