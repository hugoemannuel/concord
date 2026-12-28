package aviso

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const selectFrom = `
	SELECT a.id, a.titulo, a.texto, COALESCE(a.imagem_id::text, ''), a.botao_texto, a.botao_destino,
		a.destinatario_tipo,
		COALESCE(a.alvo_usuario_id::text, a.alvo_servidor_id::text, ''),
		COALESCE(
			CASE a.destinatario_tipo
				WHEN 'usuario' THEN '@' || tu.username
				WHEN 'servidor' THEN ts.name
				ELSE ''
			END, ''
		),
		a.criado_em, a.expira_em, a.encerrado_em
	FROM avisos a
	LEFT JOIN users tu ON tu.id = a.alvo_usuario_id
	LEFT JOIN servers ts ON ts.id = a.alvo_servidor_id `

func (r *Repository) list(ctx context.Context, tail string, args ...any) ([]Announcement, error) {
	rows, err := r.db.Query(ctx, selectFrom+tail, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanAnnouncement)
}

func scanAnnouncement(row pgx.CollectableRow) (Announcement, error) {
	var a Announcement
	var imageID string
	err := row.Scan(
		&a.ID, &a.Title, &a.Text, &imageID, &a.ButtonLabel, &a.ButtonTarget,
		&a.TargetType, &a.TargetID, &a.TargetLabel,
		&a.CreatedAt, &a.ExpiresAt, &a.EndedAt,
	)
	a.ImageURL = imageURL(imageID)
	return a, err
}

// ActiveForUser: avisos no ar visíveis a userID (globais, direcionados a ele
// ou a servidores dos quais é membro), do mais antigo ao mais novo.
func (r *Repository) ActiveForUser(ctx context.Context, userID string, now time.Time) ([]Announcement, error) {
	if uuid.Validate(userID) != nil {
		return r.ActiveGlobal(ctx, now)
	}
	return r.list(ctx, `
		WHERE a.encerrado_em IS NULL AND a.expira_em > $2
			AND (
				a.destinatario_tipo = 'todos'
				OR (a.destinatario_tipo = 'usuario' AND a.alvo_usuario_id = $1::uuid)
				OR (a.destinatario_tipo = 'servidor' AND a.alvo_servidor_id IS NOT NULL
					AND EXISTS (SELECT 1 FROM server_members sm WHERE sm.server_id = a.alvo_servidor_id AND sm.user_id = $1::uuid))
			)
		ORDER BY a.criado_em, a.id`, userID, now)
}

// ActiveGlobal: avisos globais no ar em now, do mais antigo ao mais novo.
func (r *Repository) ActiveGlobal(ctx context.Context, now time.Time) ([]Announcement, error) {
	return r.list(ctx, `WHERE a.encerrado_em IS NULL AND a.expira_em > $1 AND a.destinatario_tipo = 'todos' ORDER BY a.criado_em, a.id`, now)
}

// Recent: os últimos enviados (globais ou direcionados), do mais novo ao mais antigo.
func (r *Repository) Recent(ctx context.Context, limit int) ([]Announcement, error) {
	return r.list(ctx, `ORDER BY a.criado_em DESC, a.id LIMIT $1`, limit)
}

var targetLabelSQL = map[string]string{
	TargetUser:   `SELECT '@' || username FROM users WHERE id = $1::uuid AND active AND NOT is_guest AND NOT is_bot`,
	TargetServer: `SELECT name FROM servers WHERE id = $1::uuid`,
}

// TargetLabel confere se o alvo existe e devolve o rótulo de exibição (@conta
// ou nome do servidor). Para "todos", devolve "".
func (r *Repository) TargetLabel(ctx context.Context, targetType, targetID string) (string, error) {
	if targetType == TargetAll {
		return "", nil
	}
	query, ok := targetLabelSQL[targetType]
	if !ok {
		return "", ErrInvalid
	}
	var label string
	err := r.db.QueryRow(ctx, query, targetID).Scan(&label)
	return label, targetErr(err)
}

func targetErr(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrTargetNotFound
	}
	return err
}

// ServerMemberIDs devolve os ids das contas que participam do servidor.
func (r *Repository) ServerMemberIDs(ctx context.Context, serverID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT user_id::text FROM server_members WHERE server_id = $1::uuid`, serverID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// ActiveTargetedUserIDs devolve as contas que têm pelo menos um aviso
// direcionado (pessoal ou de servidor) no ar em now.
func (r *Repository) ActiveTargetedUserIDs(ctx context.Context, now time.Time) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT uid::text FROM (
			SELECT a.alvo_usuario_id AS uid
			FROM avisos a
			WHERE a.encerrado_em IS NULL AND a.expira_em > $1
				AND a.destinatario_tipo = 'usuario' AND a.alvo_usuario_id IS NOT NULL
			UNION
			SELECT sm.user_id AS uid
			FROM avisos a
			JOIN server_members sm ON sm.server_id = a.alvo_servidor_id
			WHERE a.encerrado_em IS NULL AND a.expira_em > $1
				AND a.destinatario_tipo = 'servidor' AND a.alvo_servidor_id IS NOT NULL
		) targets`, now)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

func targetColumnIDs(a Announcement) (userID, serverID string) {
	if a.TargetType == TargetUser {
		return a.TargetID, ""
	}
	if a.TargetType == TargetServer {
		return "", a.TargetID
	}
	return "", ""
}

func (r *Repository) Insert(ctx context.Context, a Announcement, imageID, authorID string) error {
	targetUserID, targetServerID := targetColumnIDs(a)
	_, err := r.db.Exec(ctx, `
		INSERT INTO avisos (
			id, titulo, texto, imagem_id, botao_texto, botao_destino,
			destinatario_tipo, alvo_usuario_id, alvo_servidor_id,
			criado_por, criado_em, expira_em
		)
		VALUES ($1, $2, $3, NULLIF($4, '')::uuid, $5, $6, $7, NULLIF($8, '')::uuid, NULLIF($9, '')::uuid, $10, $11, $12)`,
		a.ID, a.Title, a.Text, imageID, a.ButtonLabel, a.ButtonTarget,
		a.TargetType, targetUserID, targetServerID,
		authorID, a.CreatedAt, a.ExpiresAt)
	return err
}

// End encerra um aviso que ainda está no ar e devolve seus dados principais
// (para entrega WS e auditoria); os outros são ErrNotFound.
func (r *Repository) End(ctx context.Context, id string, now time.Time) (Announcement, error) {
	var a Announcement
	err := r.db.QueryRow(ctx, `
		UPDATE avisos SET encerrado_em = $2
		WHERE id = $1 AND encerrado_em IS NULL AND expira_em > $2
		RETURNING id, titulo, destinatario_tipo, COALESCE(alvo_usuario_id::text, alvo_servidor_id::text, '')`,
		id, now).Scan(&a.ID, &a.Title, &a.TargetType, &a.TargetID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Announcement{}, ErrNotFound
	}
	return a, err
}
