package alert

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"log"
	"net"
	"net/url"
	"slices"
	"time"
)

// Certificado vencendo: o que o Caddy entrega na porta 443 de cada endereço
// público. Ele renova sozinho 30 dias antes; menos de 14 é a renovação falhando
// (DNS, porta 80, limite do Let's Encrypt), e vencido ninguém abre o app. O Caddy
// só escreve isso no próprio log. Uma leitura por hora.
const (
	certWarn    = 14 * 24 * time.Hour
	certCrit    = 3 * 24 * time.Hour
	certRefresh = time.Hour
	certTimeout = 5 * time.Second
)

// CertExpiry diz até quando vale o certificado de host.
type CertExpiry func(ctx context.Context, host string) (time.Time, error)

// CertificateRule confere os endereços https da lista (os outros, como o
// localhost de dev, ficam de fora). ok = false: não há nenhum.
func CertificateRule(urls []string, expiry CertExpiry) (rule Rule, ok bool) {
	hosts := httpsHosts(urls)
	return Rule{
		ID: "cert_expiring", Title: "Certificado do site", Channel: ChannelInfra, Tab: "servidor",
		Check: cached(certRefresh, func(ctx context.Context, now time.Time) (Reading, error) {
			// Um prazo só para todos: a rodada das outras regras espera por esta.
			ctx, cancel := context.WithTimeout(ctx, certTimeout)
			defer cancel()
			host, until, err := firstToExpire(ctx, hosts, expiry)
			if err != nil {
				log.Printf("[alert] %v", err)
			}
			if host == "" {
				// Sem erro: tentar de novo só daqui a uma hora, não a cada minuto.
				return Reading{Level: LevelUnknown}, nil
			}
			return certReading(host, until, now), nil
		}),
	}, len(hosts) > 0
}

func httpsHosts(urls []string) []string {
	var hosts []string
	for _, raw := range urls {
		if u, err := url.Parse(raw); err == nil && u.Scheme == "https" && u.Hostname() != "" {
			hosts = append(hosts, u.Hostname())
		}
	}
	slices.Sort(hosts)
	return slices.Compact(hosts)
}

// firstToExpire: o que vence antes, entre os que responderam ("" = nenhum).
func firstToExpire(ctx context.Context, hosts []string, expiry CertExpiry) (string, time.Time, error) {
	var first string
	var until time.Time
	var errs []error
	for _, host := range hosts {
		at, err := expiry(ctx, host)
		if err != nil {
			errs = append(errs, fmt.Errorf("certificado de %s: %w", host, err))
			continue
		}
		if first == "" || at.Before(until) {
			first, until = host, at
		}
	}
	return first, until, errors.Join(errs...)
}

func certReading(host string, until, now time.Time) Reading {
	left := until.Sub(now)
	if left > certWarn {
		return Reading{Level: LevelOK}
	}
	level := LevelWarning
	if left <= certCrit {
		level = LevelCritical
	}
	what := fmt.Sprintf("vence em %s", duration(max(left, 0)))
	if left <= 0 {
		what = "venceu e o app não abre"
	}
	return Reading{Level: level, Text: fmt.Sprintf(
		"o certificado de %s %s: o Caddy não está conseguindo renovar; veja journalctl -u caddy | grep -iE 'renew|acme'", host, what)}
}

// ServedCertExpiry lê o certificado que a porta 443 do host entrega. Não valida a
// cadeia: um certificado já vencido também precisa ser lido, e nada é enviado.
func ServedCertExpiry(ctx context.Context, host string) (time.Time, error) {
	dialer := tls.Dialer{Config: &tls.Config{ServerName: host, InsecureSkipVerify: true, MinVersion: tls.VersionTLS12}} //nolint:gosec // só lê a validade
	conn, err := dialer.DialContext(ctx, "tcp", net.JoinHostPort(host, "443"))
	if err != nil {
		return time.Time{}, err
	}
	defer conn.Close()
	certs := conn.(*tls.Conn).ConnectionState().PeerCertificates
	if len(certs) == 0 {
		return time.Time{}, errors.New("sem certificado")
	}
	return certs[0].NotAfter, nil
}
