package server

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Entrada de membros no servidor (cadastro em server_members).

func (r *Repository) AddingUserServer(
	ctx context.Context,
	server *Server,
	serverMember *ServerMember,
	userID string,
	role string,
) error {
	err := r.db.QueryRow(
		ctx,
		`
		INSERT INTO server_members (
			server_id,
			user_id,
			role
		)
		VALUES ($1, $2, $3)
		RETURNING
			server_id,
			user_id,
			role,
			joined_at,
			updated_at
		`,
		server.ID,
		userID,
		role,
	).Scan(
		&serverMember.ServerID,
		&serverMember.UserID,
		&serverMember.Role,
		&serverMember.JoinedAt,
		&serverMember.UpdatedAt,
	)
	r.invalidatePerms(server.ID)
	return err
}

// AddMemberIfMissing põe alguém no servidor sem falhar se já estiver lá.
// Se o usuário for um bot (is_bot = TRUE), vincula também o cargo de sistema (Bots).
func (r *Repository) AddMemberIfMissing(ctx context.Context, serverID string, userID string, role string) error {
	if _, err := r.db.Exec(ctx,
		`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
		serverID, userID, role); err != nil {
		return err
	}
	_, err := r.db.Exec(ctx,
		`INSERT INTO member_roles (server_id, user_id, role_id)
		 SELECT $1, $2, r.id
		 FROM roles r
		 JOIN users u ON u.id = $2
		 WHERE r.server_id = $1 AND r.is_system = TRUE AND u.is_bot = TRUE
		 ON CONFLICT DO NOTHING`,
		serverID, userID)
	r.invalidatePerms(serverID)
	return err
}

// AddMemberSpending grava o membro e, antes, o gasto do convite, na mesma
// transação: se a pessoa não entra, o uso não conta. Dois pedidos juntos da mesma
// pessoa dão uma entrada só (o outro é ErrAlreadyMember). joined (nil = nada) roda
// depois do membro gravado.
func (r *Repository) AddMemberSpending(ctx context.Context, serverID, userID string, spend func(pgx.Tx) error, joined JoinStep) error {
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if spend != nil {
			if err := spend(tx); err != nil {
				return err
			}
		}
		_, err := tx.Exec(ctx, `INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, serverID, userID)
		if err != nil || joined == nil {
			return err
		}
		return joined(ctx, tx, serverID, userID)
	})
	r.invalidatePerms(serverID)
	if isUniqueViolation(err) {
		return ErrAlreadyMember
	}
	return err
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
