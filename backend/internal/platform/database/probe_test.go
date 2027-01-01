package database

import (
	"context"
	"os"
	"testing"
	"time"
)

// Pool dos pedidos cheio não é banco fora do ar.
func TestProbeRespondeComOPoolCheioDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	for range db.Config().MaxConns {
		conn, err := db.Acquire(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(conn.Release)
	}
	ctx, cancel := context.WithTimeout(t.Context(), 200*time.Millisecond)
	defer cancel()
	if db.Ping(ctx) == nil {
		t.Fatal("o pool deveria estar cheio")
	}
	ctx, cancel = context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	if err := Probe(db)(ctx); err != nil {
		t.Errorf("com o pool cheio e o banco de pé = %v", err)
	}
}
