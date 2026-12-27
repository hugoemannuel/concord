package database

import (
	"context"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// DefaultMaxConns é o tamanho do pool quando o DATABASE_URL não traz
// pool_max_conns. O padrão do pgx é 4 (ou o número de CPUs): pouco para o chat,
// os pedidos formavam fila esperando conexão (ver "Pool do banco" na
// observabilidade). O Postgres aceita 100 conexões por padrão.
const DefaultMaxConns = 20

// poolConfig lê o DATABASE_URL e aplica o tamanho padrão do pool. Quem define
// pool_max_conns na URL (maior ou menor) continua mandando.
func poolConfig(databaseURL string) (*pgxpool.Config, error) {
	config, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("failed to parse database URL: %w", err)
	}
	if !strings.Contains(databaseURL, "pool_max_conns=") {
		config.MaxConns = DefaultMaxConns
	}
	return config, nil
}

func Connect(databaseURL string) (*pgxpool.Pool, error) {
	return ConnectWithTracer(databaseURL, nil)
}

// ConnectWithTracer abre o pool com um pgx.QueryTracer opcional (ex.: apptrace).
func ConnectWithTracer(databaseURL string, tracer pgx.QueryTracer) (*pgxpool.Pool, error) {
	config, err := poolConfig(databaseURL)
	if err != nil {
		return nil, err
	}
	if tracer != nil {
		config.ConnConfig.Tracer = tracer
	}

	ctx, cancel := context.WithTimeout(
		context.Background(),
		5*time.Second,
	)
	defer cancel()

	db, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, fmt.Errorf("failed to create database pool: %w", err)
	}

	if err := db.Ping(ctx); err != nil {
		db.Close()
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	return db, nil
}

const connectRetryInterval = 500 * time.Millisecond

// ConnectWithRetry tenta Connect até dar certo ou passar `wait`: depois de um
// boot da VPS o Postgres do Docker pode levar alguns segundos para aceitar
// conexões. URL inválida falha na hora.
func ConnectWithRetry(databaseURL string, wait time.Duration) (*pgxpool.Pool, error) {
	return ConnectWithRetryTracer(databaseURL, wait, nil)
}

// ConnectWithRetryTracer é igual a ConnectWithRetry, anexando um QueryTracer opcional.
func ConnectWithRetryTracer(databaseURL string, wait time.Duration, tracer pgx.QueryTracer) (*pgxpool.Pool, error) {
	if _, err := poolConfig(databaseURL); err != nil {
		return nil, err
	}
	deadline := time.Now().Add(wait)
	for {
		db, err := ConnectWithTracer(databaseURL, tracer)
		if err == nil {
			return db, nil
		}
		if time.Now().Add(connectRetryInterval).After(deadline) {
			return nil, err
		}
		log.Printf("banco ainda fora (%v); tentando de novo", err)
		time.Sleep(connectRetryInterval)
	}
}
