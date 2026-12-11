// Package rankprivacy é a opção de cada pessoa "aparecer nos ranks". Desligada,
// ela continua na mesma posição em todo rank que lista pessoas (nível, apoio e
// os que vierem), mas a linha sai como "Pessoa oculta": sem nome, @, foto nem
// id. Cada rank lê a coluna com Column e mascara a própria linha; quem precisa
// saber da troca (cache, aviso em tempo real) se registra em Listeners.
package rankprivacy

import (
	"context"
	"sync"
)

// Column é a expressão SQL da opção para a tabela users com o alias dado.
func Column(alias string) string { return alias + ".show_in_rankings" }

// Listeners avisa os ranks quando alguém troca a opção (limpar cache,
// reenviar o top ao vivo). O zero vale; nil não avisa ninguém.
type Listeners struct {
	mu  sync.Mutex
	fns []func(context.Context)
}

func (l *Listeners) Add(fn func(context.Context)) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.fns = append(l.fns, fn)
}

func (l *Listeners) Changed(ctx context.Context) {
	if l == nil {
		return
	}
	l.mu.Lock()
	fns := append([]func(context.Context){}, l.fns...)
	l.mu.Unlock()
	for _, fn := range fns {
		fn(ctx)
	}
}
