package comunicado

import (
	"context"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// O histórico (comunicado_envios, migration 000257) e a busca do painel.

// Open grava a linha antes do primeiro destinatário.
func (r *Repository) Open(ctx context.Context, e Entry, at time.Time) (string, error) {
	var id string
	err := r.db.QueryRow(ctx, `
		INSERT INTO comunicado_envios (autor_id, pela_vps, teste, texto, para_todos, destinatarios, iniciado_em)
		VALUES (NULLIF($1, '')::uuid, $2, $3, $4, $5, $6, $7) RETURNING id::text`,
		e.AuthorID, e.ViaVPS, e.Test, e.Text, e.All, e.Recipients, at).Scan(&id)
	return id, err
}

// Close grava o resultado.
func (r *Repository) Close(ctx context.Context, id string, res Result, at time.Time) error {
	_, err := r.db.Exec(ctx, `
		UPDATE comunicado_envios SET enviados = $2, falharam = $3::uuid[], concluido_em = $4 WHERE id = $1`,
		id, res.Sent, nonNilIDs(res.Failed), at)
	return err
}

// Recent: os últimos envios de verdade (sem os testes), do mais novo ao mais velho.
func (r *Repository) Recent(ctx context.Context, limit int) ([]Envio, error) {
	rows, err := r.db.Query(ctx, `
		SELECT e.id::text, u.id::text, COALESCE(u.username, ''), COALESCE(u.display_name, ''),
		       e.pela_vps, e.texto, e.para_todos, e.destinatarios, e.enviados, e.falharam::text[],
		       e.iniciado_em, e.concluido_em
		FROM comunicado_envios e LEFT JOIN users u ON u.id = e.autor_id
		WHERE NOT e.teste
		ORDER BY e.iniciado_em DESC, e.id
		LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanEnvio)
}

func scanEnvio(row pgx.CollectableRow) (Envio, error) {
	var e Envio
	var authorID *string
	var a Author
	err := row.Scan(&e.ID, &authorID, &a.Username, &a.DisplayName, &e.ViaVPS, &e.Text, &e.All,
		&e.Recipients, &e.Sent, &e.Failed, &e.StartedAt, &e.FinishedAt)
	if authorID != nil {
		a.ID = *authorID
		e.Author = &a
	}
	e.Failed = nonNilIDs(e.Failed)
	return e, err
}

// TestedSince: a pessoa mandou este texto só para si desde since, e chegou.
func (r *Repository) TestedSince(ctx context.Context, authorID, text string, since time.Time) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM comunicado_envios
		WHERE teste AND autor_id = $1 AND texto = $2 AND iniciado_em >= $3 AND enviados = 1)`,
		authorID, text, since).Scan(&ok)
	return ok, err
}

// SentToAllSince: o mesmo texto foi para todas as contas desde since (por
// qualquer pessoa, pelo painel ou pela VPS).
func (r *Repository) SentToAllSince(ctx context.Context, text string, since time.Time) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM comunicado_envios
		WHERE NOT teste AND para_todos AND texto = $1 AND iniciado_em >= $2)`,
		text, since).Scan(&ok)
	return ok, err
}

// likeEscaper: % e _ da busca valem como letra.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// SearchAccounts: contas que "todas" alcança (o mesmo filtro de
// ActiveAccountIDs), pelo usuário ou pelo nome de exibição.
func (r *Repository) SearchAccounts(ctx context.Context, q string, limit int) ([]Account, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id::text, username, COALESCE(display_name, ''), COALESCE(avatar_url, '')
		FROM users
		WHERE active AND NOT is_bot AND NOT is_guest
		  AND (username ILIKE '%' || $1 || '%' ESCAPE '\' OR display_name ILIKE '%' || $1 || '%' ESCAPE '\')
		ORDER BY username
		LIMIT $2`, likeEscaper.Replace(q), limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Account])
}

func nonNilIDs(ids []string) []string {
	if ids == nil {
		return []string{}
	}
	return ids
}
