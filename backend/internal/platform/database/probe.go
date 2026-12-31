package database

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Probe devolve um ping por uma conexão só dele, fora do pool dos pedidos. Pelo
// pool, "o banco está fora?" virava "sobrou conexão?": logo depois de um
// reinício, com todos voltando juntos, o /healthz dizia "database unavailable" com
// o banco de pé, e o deploy podia desfazer uma versão boa (ele espera 30 s).
func Probe(db *pgxpool.Pool) func(ctx context.Context) error {
	if db == nil {
		return db.Ping
	}
	config := db.Config()
	config.MaxConns, config.MinConns, config.MinIdleConns = 1, 0, 0
	config.MaxConnIdleTime = time.Minute
	config.ConnConfig.Tracer = nil
	probe, err := pgxpool.NewWithConfig(context.Background(), config)
	if err != nil {
		return db.Ping
	}
	return probe.Ping
}
