package botapp

import (
	"context"
	"crypto/ed25519"
	"errors"

	"github.com/jackc/pgx/v5"
)

// O que as interações precisam de um bot: para onde mandar e com que chave
// assinar. A chave privada só sai por aqui.

// URLCheckError: o endereço das interações não passou na conferência ao salvar. O
// texto diz ao dono o que corrigir.
type URLCheckError struct{ Reason string }

func (e *URLCheckError) Error() string { return e.Reason }

// InteractionTarget é para onde vão as interações do bot.
type InteractionTarget struct {
	// URL vazia: sem endereço, ou desligado por falhar demais.
	URL string
	Key ed25519.PrivateKey
}

// InteractionTarget lê o destino de um bot ativo (o dono também); senão, ErrNotFound.
func (r *Repository) InteractionTarget(ctx context.Context, botID string) (InteractionTarget, error) {
	var t InteractionTarget
	err := r.db.QueryRow(ctx, `
		SELECT CASE WHEN b.interactions_disabled_at IS NULL THEN COALESCE(b.interactions_url, '') ELSE '' END, b.private_key
		FROM bots b JOIN users u ON u.id = b.user_id JOIN users o ON o.id = b.owner_id
		WHERE b.user_id::text = $1 AND u.suspended_at IS NULL AND o.suspended_at IS NULL AND o.active`, botID).Scan(&t.URL, &t.Key)
	if errors.Is(err, pgx.ErrNoRows) {
		return t, ErrNotFound
	}
	return t, err
}

// SigningKey é a chave privada do bot, para conferir um endereço antes de gravá-lo.
func (r *Repository) SigningKey(ctx context.Context, botID string) (key ed25519.PrivateKey, err error) {
	err = r.db.QueryRow(ctx, `SELECT private_key FROM bots WHERE user_id::text = $1`, botID).Scan(&key)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	return key, err
}

// DisableInteractions desliga o endereço, se ainda é este, e guarda o motivo.
func (r *Repository) DisableInteractions(ctx context.Context, botID, url, reason string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE bots SET interactions_disabled_at = now(), interactions_error = $3
		WHERE user_id::text = $1 AND interactions_url = $2 AND interactions_disabled_at IS NULL`, botID, url, reason)
	return err
}
