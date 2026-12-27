package accountdeletion

import (
	"context"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"
)

// sharedSQL: quais destas imagens de perfil outra pessoa ainda usa. Quem copiou
// o perfil de alguém aponta para o mesmo arquivo (ADR 0011 e 0140).
var sharedSQL = `
	SELECT DISTINCT id FROM (
		SELECT ` + idOf("avatar_url") + ` AS id FROM users
		UNION ALL SELECT ` + idOf("banner_url") + ` FROM users
		UNION ALL SELECT ` + idOf("nameplate_url") + ` FROM users
		UNION ALL SELECT ` + idOf("avatar_url") + ` FROM saved_profiles
		UNION ALL SELECT ` + idOf("banner_url") + ` FROM saved_profiles
		UNION ALL SELECT ` + idOf("avatar_url") + ` FROM server_member_profiles
		UNION ALL SELECT ` + idOf("banner_url") + ` FROM server_member_profiles
		UNION ALL SELECT ` + idOf("nameplate_url") + ` FROM server_member_profiles
	) used WHERE id = ANY($1::text[])`

// keepShared tira da lista as imagens de perfil que continuam em uso. Roda com
// a conta já apagada na transação: o que sobrou no banco é dos outros.
func keepShared(ctx context.Context, tx pgx.Tx, _ string, e *Erasure) error {
	rows, _ := tx.Query(ctx, sharedSQL, profileIDs(e.Files))
	shared, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return fmt.Errorf("imagens em uso por outros: %w", err)
	}
	e.Files = dropShared(e.Files, shared)
	return nil
}

func profileIDs(files []File) []string {
	ids := []string{}
	for _, f := range files {
		if f.Kind == KindProfile {
			ids = append(ids, f.ID)
		}
	}
	return ids
}

func dropShared(files []File, shared []string) []File {
	return slices.DeleteFunc(files, func(f File) bool {
		return f.Kind == KindProfile && slices.Contains(shared, f.ID)
	})
}
