package message

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// listAfterCondition é o espelho de listBeforeCondition para avançar no
// histórico depois de pular para uma mensagem antiga: tudo que vem depois
// dela em (created_at, id).
const listAfterCondition = `AND (m.created_at, m.id) > (
				SELECT a.created_at, a.id FROM messages a WHERE a.id = $2::uuid
			)`

type listQueryMode int

const (
	listModeLatest listQueryMode = iota
	listModeBefore
	listModeAfter
	listModeAround
)

func isValidCursor(id string) bool {
	_, err := uuid.Parse(id)
	return err == nil
}

func resolveListMode(params ListParams) listQueryMode {
	if params.Around != "" {
		return listModeAround
	}
	if params.After != "" {
		return listModeAfter
	}
	if params.Before != "" {
		return listModeBefore
	}
	return listModeLatest
}

var roomListers = map[listQueryMode]func(*Repository, context.Context, roomScope, ListParams) ([]Message, error){
	listModeLatest: func(r *Repository, ctx context.Context, scope roomScope, p ListParams) ([]Message, error) {
		return r.listLatest(ctx, scope, p.Limit)
	},
	listModeBefore: func(r *Repository, ctx context.Context, scope roomScope, p ListParams) ([]Message, error) {
		return r.listBefore(ctx, scope, p.Before, p.Limit)
	},
	listModeAfter: func(r *Repository, ctx context.Context, scope roomScope, p ListParams) ([]Message, error) {
		return r.listAfter(ctx, scope, p.After, p.Limit)
	},
	listModeAround: func(r *Repository, ctx context.Context, scope roomScope, p ListParams) ([]Message, error) {
		return r.listAround(ctx, scope, p.Around, p.Limit)
	},
}

func (r *Repository) ListRoom(ctx context.Context, scope roomScope, params ListParams) ([]Message, error) {
	return roomListers[resolveListMode(params)](r, ctx, scope, params)
}

func (r *Repository) scanWithReactions(ctx context.Context, rows pgx.Rows) ([]Message, error) {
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

func (r *Repository) listLatest(ctx context.Context, scope roomScope, limit int) ([]Message, error) {
	rows, err := r.db.Query(
		ctx,
		`SELECT `+messageColumns+messageFrom+`
		WHERE m.`+scope.column+` = $1 AND `+notExpired+`
		ORDER BY m.created_at DESC, m.id DESC
		LIMIT $2`,
		scope.roomID,
		limit,
	)
	if err != nil {
		return nil, err
	}
	return r.scanWithReactions(ctx, rows)
}

func (r *Repository) listBefore(ctx context.Context, scope roomScope, before string, limit int) ([]Message, error) {
	rows, err := r.db.Query(
		ctx,
		`SELECT `+messageColumns+messageFrom+`
		WHERE m.`+scope.column+` = $1 AND `+notExpired+`
		`+listBeforeCondition+`
		ORDER BY m.created_at DESC, m.id DESC
		LIMIT $3`,
		scope.roomID,
		before,
		limit,
	)
	if err != nil {
		return nil, err
	}
	return r.scanWithReactions(ctx, rows)
}

func (r *Repository) queryAfterCursor(ctx context.Context, scope roomScope, after string, limit int) ([]Message, error) {
	rows, err := r.db.Query(
		ctx,
		`SELECT `+messageColumns+messageFrom+`
		WHERE m.`+scope.column+` = $1 AND `+notExpired+`
		`+listAfterCondition+`
		ORDER BY m.created_at ASC, m.id ASC
		LIMIT $3`,
		scope.roomID,
		after,
		limit,
	)
	if err != nil {
		return nil, err
	}
	return r.scanWithReactions(ctx, rows)
}

func (r *Repository) listAfter(ctx context.Context, scope roomScope, after string, limit int) ([]Message, error) {
	if !isValidCursor(after) {
		return []Message{}, nil
	}
	messages, err := r.queryAfterCursor(ctx, scope, after, limit)
	if err != nil {
		return nil, err
	}
	reverseMessages(messages)
	return messages, nil
}

func (r *Repository) findInRoom(ctx context.Context, scope roomScope, messageID string) (*Message, error) {
	row := r.db.QueryRow(
		ctx,
		`SELECT `+messageColumns+messageFrom+`
		WHERE m.id = $1 AND m.`+scope.column+` = $2 AND `+notExpired,
		messageID,
		scope.roomID,
	)
	msg, err := scanMessageRow(row)
	if err != nil {
		return nil, err
	}
	return &msg, nil
}

func (r *Repository) queryRoomSide(ctx context.Context, scope roomScope, op, order string, createdAt time.Time, id string, limit int) ([]Message, error) {
	if limit <= 0 {
		return nil, nil
	}
	rows, err := r.db.Query(
		ctx,
		`SELECT `+messageColumns+messageFrom+`
		WHERE m.`+scope.column+` = $1 AND `+notExpired+`
		AND (m.created_at, m.id) `+op+` ($2, $3::uuid)
		ORDER BY m.created_at `+order+`, m.id `+order+`
		LIMIT $4`,
		scope.roomID,
		createdAt,
		id,
		limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanMessages(rows)
}

func (r *Repository) fetchAroundSides(ctx context.Context, scope roomScope, target Message, limit int) ([]Message, []Message, error) {
	beforeLimit, afterLimit := aroundWindowLimits(limit)
	older, err := r.queryRoomSide(ctx, scope, "<", "DESC", target.CreatedAt, target.ID, beforeLimit)
	if err != nil {
		return nil, nil, err
	}
	newer, err := r.queryRoomSide(ctx, scope, ">", "ASC", target.CreatedAt, target.ID, afterLimit)
	if err != nil {
		return nil, nil, err
	}
	return older, newer, nil
}

func (r *Repository) fetchAroundTarget(ctx context.Context, scope roomScope, target Message, limit int) ([]Message, error) {
	older, newer, err := r.fetchAroundSides(ctx, scope, target, limit)
	if err != nil {
		return nil, err
	}
	combined := combineAroundMessages(older, target, newer)
	if err := r.attachReactions(ctx, combined); err != nil {
		return nil, err
	}
	return combined, nil
}

func (r *Repository) loadAroundTarget(ctx context.Context, scope roomScope, around string) (*Message, error) {
	if !isValidCursor(around) {
		return nil, nil
	}
	target, err := r.findInRoom(ctx, scope, around)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return target, err
}

func (r *Repository) listAround(ctx context.Context, scope roomScope, around string, limit int) ([]Message, error) {
	target, err := r.loadAroundTarget(ctx, scope, around)
	if err != nil {
		return nil, err
	}
	if target == nil {
		return []Message{}, nil
	}
	return r.fetchAroundTarget(ctx, scope, *target, limit)
}
