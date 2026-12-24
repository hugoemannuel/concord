package apiaccess

import (
	"context"

	"gin-quickstart/backend/internal/apicredential"
)

// principalKey é privada: só este pacote põe uma credencial no contexto do
// pedido. Nenhum cabeçalho vira isto.
type principalKey struct{}

// WithPrincipal marca o pedido como feito por uma credencial já resolvida. É como
// o servidor MCP chama o motor do gin por dentro: o pedido passa pela mesma
// tabela, pelos mesmos escopos e pelos mesmos limites do que veio pela rede.
func WithPrincipal(ctx context.Context, cred apicredential.Credential) context.Context {
	return context.WithValue(ctx, principalKey{}, cred)
}

func principalOf(ctx context.Context) (apicredential.Credential, bool) {
	cred, ok := ctx.Value(principalKey{}).(apicredential.Credential)
	return cred, ok
}
