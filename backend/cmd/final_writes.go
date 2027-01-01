package main

import (
	"context"
	"log"
	"time"
)

// finalWriteTimeout: quanto se espera, no desligamento, para as métricas do
// último pedaço irem ao banco. Cada segundo aqui é tempo sem servidor.
const finalWriteTimeout = 2 * time.Second

// onExit registra uma gravação para depois que os últimos pedidos terminaram e
// antes de o banco fechar.
func (a *app) onExit(what string, write func(ctx context.Context) error) {
	a.finalWrites = append(a.finalWrites, finalWrite{what, write})
}

type finalWrite struct {
	what  string
	write func(ctx context.Context) error
}

// writeFinals roda as gravações do desligamento; o que falhar só vai para o log.
func (a *app) writeFinals() {
	ctx, cancel := context.WithTimeout(context.Background(), finalWriteTimeout)
	defer cancel()
	for _, f := range a.finalWrites {
		if err := f.write(ctx); err != nil {
			log.Printf("desligamento: %s: %v", f.what, err)
		}
	}
}
