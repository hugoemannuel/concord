package main

import (
	"log"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

func loadEnvFrom(candidates ...string) {
	for _, path := range candidates {
		if _, err := os.Stat(path); err == nil {
			if err := godotenv.Load(path); err != nil {
				log.Printf("failed to load %s: %v", path, err)
			}
			return
		}
	}
	log.Println("No .env file found")
}

func loadEnv() {
	loadEnvFrom(".env", "../.env", "../../.env", "backend/.env")
}

// envOr devolve a variável de ambiente ou o padrão, se vazia.
func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// envMegabytes lê um tamanho em MB (inteiro positivo) e o devolve em bytes.
func envMegabytes(key string, fallback int64) int64 {
	mb, err := strconv.ParseInt(envOr(key, strconv.FormatInt(fallback, 10)), 10, 32)
	if err != nil || mb <= 0 {
		log.Printf("%s inválido; usando %d MB", key, fallback)
		mb = fallback
	}
	return mb << 20
}

// envList lê uma lista separada por vírgula, sem itens vazios.
func envList(key string) []string {
	var items []string
	for item := range strings.SplitSeq(os.Getenv(key), ",") {
		if item = strings.TrimSpace(item); item != "" {
			items = append(items, item)
		}
	}
	return items
}

func findMigrationsDir() string {
	// O deploy aplica as migrations novas de uma pasta à parte antes de
	// trocá-las pelas do binário no ar (scripts/deploy-vps.sh).
	if dir := os.Getenv("MIGRATIONS_DIR"); dir != "" {
		return dir
	}
	candidates := []string{"migrations", "../migrations", "../../migrations", "backend/migrations"}
	for _, path := range candidates {
		if info, err := os.Stat(path); err == nil && info.IsDir() {
			return path
		}
	}
	return "migrations"
}

func findDecorationsDir() string {
	if dir := os.Getenv("DECORATIONS_DIR"); dir != "" {
		return dir
	}
	candidates := []string{"decorations", "assets/decorations", "../assets/decorations", "../../assets/decorations", "backend/assets/decorations"}
	for _, path := range candidates {
		if info, err := os.Stat(path); err == nil && info.IsDir() {
			return path
		}
	}
	return "assets/decorations"
}
