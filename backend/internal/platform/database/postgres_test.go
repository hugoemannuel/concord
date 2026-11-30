package database

import (
	"testing"
	"time"
)

// Na subida da VPS o backend pode chegar antes do Postgres do Docker: em vez
// de morrer na primeira tentativa (e o systemd desistir), tenta de novo.
func TestConnectWithRetryKeepsTryingUntilDeadline(t *testing.T) {
	begin := time.Now()
	_, err := ConnectWithRetry("postgres://u:p@127.0.0.1:1/x?sslmode=disable", 1200*time.Millisecond)
	if err == nil {
		t.Fatal("conectou numa porta fechada")
	}
	if waited := time.Since(begin); waited < time.Second || waited > 4*time.Second {
		t.Fatalf("desistiu em %v, want ~1,2 s", waited)
	}
}

func TestConnectWithRetryRejectsBadURLAtOnce(t *testing.T) {
	begin := time.Now()
	if _, err := ConnectWithRetry("::não é url", 5*time.Second); err == nil {
		t.Fatal("aceitou URL inválida")
	}
	if waited := time.Since(begin); waited > time.Second {
		t.Fatalf("URL inválida esperou %v", waited)
	}
}

// O padrão do pgx (4 conexões, ou o número de CPUs) fazia os pedidos formarem
// fila: sem pool_max_conns no DATABASE_URL o pool passa a ter DefaultMaxConns.
// Quem definiu o tamanho na URL (mesmo menor) continua mandando.
func TestPoolConfigMaxConns(t *testing.T) {
	cases := []struct {
		name string
		url  string
		want int32
	}{
		{"sem pool_max_conns usa o padrão do app", "postgres://u:p@127.0.0.1:5432/x?sslmode=disable", DefaultMaxConns},
		{"sem parâmetro nenhum usa o padrão do app", "postgres://u:p@127.0.0.1:5432/x", DefaultMaxConns},
		{"URL com pool menor é respeitada", "postgres://u:p@127.0.0.1:5432/x?pool_max_conns=4", 4},
		{"URL com pool maior é respeitada", "postgres://u:p@127.0.0.1:5432/x?sslmode=disable&pool_max_conns=50", 50},
		{"formato chave=valor com pool é respeitado", "host=127.0.0.1 user=u password=p dbname=x pool_max_conns=8", 8},
		{"formato chave=valor sem pool usa o padrão do app", "host=127.0.0.1 user=u password=p dbname=x", DefaultMaxConns},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			config, err := poolConfig(tc.url)
			if err != nil {
				t.Fatalf("poolConfig: %v", err)
			}
			if config.MaxConns != tc.want {
				t.Errorf("MaxConns = %d, quer %d", config.MaxConns, tc.want)
			}
		})
	}
}

func TestPoolConfigRejectsBadURL(t *testing.T) {
	if _, err := poolConfig("::não é url"); err == nil {
		t.Fatal("aceitou URL inválida")
	}
}
