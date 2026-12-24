package oauth

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository: programas registrados, códigos e ligações. Os tokens de acesso
// são do apicredential; apagar a ligação leva os dela junto (ON DELETE CASCADE).
type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) FindClient(ctx context.Context, id string) (Client, error) {
	c := Client{ID: id}
	err := r.db.QueryRow(ctx, `SELECT name, redirect_uris FROM oauth_clients WHERE id = $1`, id).Scan(&c.Name, &c.RedirectURIs)
	if errors.Is(err, pgx.ErrNoRows) {
		return Client{}, ErrUnknownClient
	}
	return c, err
}

// InsertClient guarda o registro, até MaxClients. Cheio, sai o mais antigo que
// ninguém autorizou: quem registra em massa só derruba os próprios registros.
func (r *Repository) InsertClient(ctx context.Context, c Client) error {
	if _, err := r.db.Exec(ctx, `
		DELETE FROM oauth_clients WHERE (SELECT count(*) FROM oauth_clients) >= $1 AND id = (
			SELECT id FROM oauth_clients WHERE last_used_at IS NULL ORDER BY created_at LIMIT 1)`, MaxClients); err != nil {
		return err
	}
	tag, err := r.db.Exec(ctx, `
		INSERT INTO oauth_clients (id, name, redirect_uris)
		SELECT $1, $2, $3 WHERE (SELECT count(*) FROM oauth_clients) < $4`, c.ID, c.Name, c.RedirectURIs, MaxClients)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrTooManyClients
	}
	return err
}

// TouchClient: alguém autorizou o programa agora.
func (r *Repository) TouchClient(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `UPDATE oauth_clients SET last_used_at = now() WHERE id = $1`, id)
	return err
}

// SaveCode grava o código com a versão de sessão de agora.
func (r *Repository) SaveCode(ctx context.Context, hash []byte, c Code) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO oauth_codes (code_hash, user_id, client_id, client_name, redirect_uri, scopes, resource, code_challenge, expires_at, session_version)
		SELECT $1, u.id, $3, $4, $5, $6, $7, $8, $9, u.token_version FROM users u WHERE u.id = $2`,
		hash, c.UserID, c.ClientID, c.ClientName, c.RedirectURI, c.Scopes, c.Resource, c.Challenge, c.ExpiresAt)
	return err
}

// accountOK: a conta ainda vale e não encerrou as sessões depois do "sim".
const accountOK = `u.active AND u.suspended_at IS NULL AND NOT u.is_guest AND NOT u.is_bot AND u.token_version = `

// lockGrant trava a ligação antes do código ou da renovação que aponta para ela:
// é a ordem do DELETE (desligar), e na outra os dois se travariam.
func lockGrant(ctx context.Context, tx pgx.Tx, find string, hash []byte) error {
	_, err := tx.Exec(ctx, `SELECT 1 FROM oauth_grants WHERE id = (`+find+`) FOR UPDATE`, hash)
	return err
}

// RedeemCode troca o código por uma ligação nova, numa transação: dois pedidos
// juntos não trocam o mesmo código. accept confere o resto do pedido; se recusar,
// o código continua valendo para o dono dele. Código já trocado derruba a ligação
// que nasceu dele (ErrReused).
func (r *Repository) RedeemCode(ctx context.Context, hash []byte, accept func(Code) error, refresh Refresh) (Issued, error) {
	var (
		issued Issued
		reused bool
	)
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var (
			c       Code
			grantID *string
			valid   bool
		)
		if err := lockGrant(ctx, tx, `SELECT grant_id FROM oauth_codes WHERE code_hash = $1`, hash); err != nil {
			return err
		}
		err := tx.QueryRow(ctx, `
			SELECT c.user_id::text, c.client_id, c.client_name, c.scopes, c.resource, c.session_version, c.redirect_uri, c.code_challenge,
			       c.used_at IS NOT NULL, c.grant_id::text, c.expires_at > now() AND `+accountOK+`c.session_version
			FROM oauth_codes c JOIN users u ON u.id = c.user_id WHERE c.code_hash = $1 FOR UPDATE OF c`, hash).
			Scan(&c.UserID, &c.ClientID, &c.ClientName, &c.Scopes, &c.Resource, &c.SessionVersion, &c.RedirectURI, &c.Challenge, &reused, &grantID, &valid)
		if err != nil {
			return noGrant(err)
		}
		issued = Issued{Grant: c.Grant}
		if reused {
			if grantID != nil {
				issued.ID = *grantID
			}
			return deleteGrant(ctx, tx, grantID)
		}
		if !valid {
			return ErrInvalidGrant
		}
		if err := accept(c); err != nil {
			return err
		}
		if issued.ID, err = insertGrant(ctx, tx, c.Grant); err != nil {
			return err
		}
		if err := insertRefresh(ctx, tx, issued.ID, refresh); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE oauth_codes SET used_at = now(), grant_id = $2 WHERE code_hash = $1`, hash, issued.ID)
		return err
	})
	if err == nil && reused {
		err = ErrReused
	}
	return issued, err
}

func noGrant(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrInvalidGrant
	}
	return err
}

func deleteGrant(ctx context.Context, tx pgx.Tx, id *string) error {
	_, err := tx.Exec(ctx, `DELETE FROM oauth_grants WHERE id = $1`, id)
	return err
}

// insertGrant cria a ligação; acima de MaxGrants, sai a parada há mais tempo.
func insertGrant(ctx context.Context, tx pgx.Tx, g Grant) (id string, err error) {
	if _, err := tx.Exec(ctx, `
		DELETE FROM oauth_grants WHERE id IN (
			SELECT id FROM oauth_grants WHERE user_id = $1 ORDER BY last_used_at DESC, id OFFSET $2)`, g.UserID, MaxGrants-1); err != nil {
		return "", fmt.Errorf("abrir espaço: %w", err)
	}
	err = tx.QueryRow(ctx, `
		INSERT INTO oauth_grants (user_id, client_id, client_name, scopes, resource, session_version)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id::text`,
		g.UserID, g.ClientID, g.ClientName, g.Scopes, g.Resource, g.SessionVersion).Scan(&id)
	return id, err
}

func insertRefresh(ctx context.Context, tx pgx.Tx, grantID string, r Refresh) error {
	_, err := tx.Exec(ctx, `INSERT INTO oauth_refresh_tokens (token_hash, grant_id, expires_at) VALUES ($1, $2, $3)`, r.Hash, grantID, r.ExpiresAt)
	return err
}

// RotateRefresh gasta a renovação e grava a próxima. Uma já gasta derruba a
// ligação inteira: alguém tem uma cópia dela (ErrReused).
func (r *Repository) RotateRefresh(ctx context.Context, hash []byte, accept func(Grant) error, next Refresh) (Issued, error) {
	var (
		g      Issued
		reused bool
	)
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var valid bool
		if err := lockGrant(ctx, tx, `SELECT grant_id FROM oauth_refresh_tokens WHERE token_hash = $1`, hash); err != nil {
			return err
		}
		err := tx.QueryRow(ctx, `
			SELECT g.id::text, g.user_id::text, g.client_id, g.client_name, g.scopes, g.resource, g.session_version,
			       r.used_at IS NOT NULL, r.expires_at > now() AND `+accountOK+`g.session_version
			FROM oauth_refresh_tokens r JOIN oauth_grants g ON g.id = r.grant_id JOIN users u ON u.id = g.user_id
			WHERE r.token_hash = $1 FOR UPDATE OF r`, hash).
			Scan(&g.ID, &g.UserID, &g.ClientID, &g.ClientName, &g.Scopes, &g.Resource, &g.SessionVersion, &reused, &valid)
		switch {
		case err != nil:
			return noGrant(err)
		case reused:
			return deleteGrant(ctx, tx, &g.ID)
		case !valid:
			return ErrInvalidGrant
		}
		if err := accept(g.Grant); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE oauth_refresh_tokens SET used_at = now() WHERE token_hash = $1`, hash); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE oauth_grants SET last_used_at = now() WHERE id = $1`, g.ID); err != nil {
			return err
		}
		return insertRefresh(ctx, tx, g.ID, next)
	})
	if err == nil && reused {
		err = ErrReused
	}
	return g, err
}

// UndoRotation devolve a renovação: o token novo não chegou a sair.
func (r *Repository) UndoRotation(ctx context.Context, old, next []byte) error {
	return pgx.BeginFunc(context.WithoutCancel(ctx), r.db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM oauth_refresh_tokens WHERE token_hash = $1`, next); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `UPDATE oauth_refresh_tokens SET used_at = NULL WHERE token_hash = $1`, old)
		return err
	})
}

func (r *Repository) DeleteGrant(ctx context.Context, userID, grantID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `DELETE FROM oauth_grants WHERE user_id = $1 AND id::text = $2`, userID, grantID)
	return tag.RowsAffected() > 0, err
}

// FindGrantByToken acha a ligação pelo hash do token de acesso ou do de renovação.
func (r *Repository) FindGrantByToken(ctx context.Context, hash []byte) (Issued, error) {
	var g Issued
	err := r.db.QueryRow(ctx, `
		SELECT id::text, user_id::text, client_id FROM oauth_grants WHERE id = (
			SELECT grant_id FROM oauth_refresh_tokens WHERE token_hash = $1
			UNION ALL SELECT grant_id FROM api_credentials WHERE token_hash = $1 AND grant_id IS NOT NULL LIMIT 1)`, hash).
		Scan(&g.ID, &g.UserID, &g.ClientID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Issued{}, ErrNotFound
	}
	return g, err
}

type connectionRow struct {
	Connection
	clientID string
}

// Connections: as ligações que ainda valem. O uso é o do token de acesso mais
// recente (gravado de minuto em minuto) ou a última renovação.
func (r *Repository) Connections(ctx context.Context, userID string) ([]connectionRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT g.id::text, g.client_id, g.client_name, g.scopes, g.created_at,
		       GREATEST(g.last_used_at, (SELECT max(c.last_used_at) FROM api_credentials c WHERE c.grant_id = g.id)) AS used
		FROM oauth_grants g JOIN users u ON u.id = g.user_id
		WHERE g.user_id = $1 AND g.session_version = u.token_version
		ORDER BY used DESC, g.id LIMIT $2`, userID, MaxGrants)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (connectionRow, error) {
		var c connectionRow
		err := row.Scan(&c.ID, &c.clientID, &c.ClientName, &c.Scopes, &c.CreatedAt, &c.LastUsedAt)
		return c, err
	})
}

// Quanto o que não vale mais fica guardado.
const (
	// spentTTL: a renovação gasta fica para denunciar o reuso.
	spentTTL = 30 * 24 * time.Hour
	// Registro que ninguém autorizou, e o que ficou sem ligação nenhuma.
	unusedClientTTL = 24 * time.Hour
	idleClientTTL   = 90 * 24 * time.Hour
)

// Cleanup apaga códigos e renovações velhos, ligações que não renovam mais e
// registros parados.
func (r *Repository) Cleanup(ctx context.Context) error {
	for _, step := range []struct {
		sql  string
		args []any
	}{
		{`DELETE FROM oauth_codes WHERE expires_at < now() - interval '1 day'`, nil},
		{`DELETE FROM oauth_refresh_tokens WHERE expires_at < now() OR used_at < now() - make_interval(secs => $1)`, []any{spentTTL.Seconds()}},
		{`DELETE FROM oauth_grants g USING users u WHERE u.id = g.user_id AND (g.session_version <> u.token_version
			OR NOT EXISTS (SELECT 1 FROM oauth_refresh_tokens r WHERE r.grant_id = g.id AND r.used_at IS NULL))`, nil},
		{`DELETE FROM oauth_clients c WHERE NOT EXISTS (SELECT 1 FROM oauth_grants g WHERE g.client_id = c.id)
			AND ((c.last_used_at IS NULL AND c.created_at < now() - make_interval(secs => $1))
			  OR c.last_used_at < now() - make_interval(secs => $2))`, []any{unusedClientTTL.Seconds(), idleClientTTL.Seconds()}},
	} {
		if _, err := r.db.Exec(ctx, step.sql, step.args...); err != nil {
			return err
		}
	}
	return nil
}
