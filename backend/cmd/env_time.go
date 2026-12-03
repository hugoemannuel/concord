package main

import (
	"log"
	"strings"
	"time"
)

// envTime lê uma data do .env (RFC 3339 com fuso, ex.: 2026-12-15T23:59:00-03:00).
// nil sem valor ou com data inválida: a campanha (ou votação) fica desligada.
func envTime(name, raw string) *time.Time {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	t, err := time.Parse(time.RFC3339, raw)
	if err != nil {
		log.Printf("%s inválida (%q): desligada", name, raw)
		return nil
	}
	return &t
}
