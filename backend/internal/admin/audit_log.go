package admin

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

// AuditLog grava as ações do time em admin_audit_log. Outras áreas registram
// uma ação assim (ADR 0097):
//
//	admin.NewAuditLog(db).Record(ctx, admin.Entry{
//		ActorID: userID, Action: "comunicado.enviar",
//		TargetType: "comunicado", TargetID: id, Detail: map[string]any{"contas": n},
//	})
type AuditLog struct {
	db *pgxpool.Pool
}

func NewAuditLog(db *pgxpool.Pool) *AuditLog {
	return &AuditLog{db: db}
}

// Record grava uma entrada. ErrInvalid: ação vazia ou longa, alvo longo ou
// detalhe acima de MaxDetailBytes.
func (l *AuditLog) Record(ctx context.Context, e Entry) error {
	detail, err := entryDetail(e)
	if err != nil {
		return err
	}
	_, err = l.db.Exec(ctx, `
		INSERT INTO admin_audit_log (actor_id, action, target_type, target_id, detail)
		VALUES (NULLIF($1, '')::uuid, $2, $3, $4, $5)`,
		e.ActorID, e.Action, e.TargetType, e.TargetID, detail)
	if err != nil {
		return fmt.Errorf("gravar auditoria do painel: %w", err)
	}
	return nil
}

// entryDetail confere os limites da tabela e devolve o detalhe em JSON.
func entryDetail(e Entry) ([]byte, error) {
	if e.Action == "" || len(e.Action) > MaxActionLen || len(e.TargetType) > 32 || len(e.TargetID) > 64 {
		return nil, ErrInvalid
	}
	if e.Detail == nil {
		return []byte(`{}`), nil
	}
	b, err := json.Marshal(e.Detail)
	if err != nil || len(b) > MaxDetailBytes {
		return nil, ErrInvalid
	}
	return b, nil
}
