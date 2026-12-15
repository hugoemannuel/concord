// Package localonly reconhece o pedido que veio da própria máquina, para as
// rotas /internal/* (fora de /api, sem sessão: quem chama é o systemd ou quem
// está na VPS).
package localonly

import (
	"net"
	"net/http"
)

// FromThisMachine: veio de 127.0.0.1/::1 e não passou por proxy (todo pedido
// que passa pelo Caddy traz X-Forwarded-For).
func FromThisMachine(r *http.Request) bool {
	for _, header := range []string{"X-Forwarded-For", "Forwarded", "X-Real-IP"} {
		if r.Header.Get(header) != "" {
			return false
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	return err == nil && ip != nil && ip.IsLoopback()
}
