package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"maps"
	"os"
	"os/signal"
	"slices"
	"syscall"

	"gin-quickstart/backend/internal/platform/media/scrub"
)

const cleanMediaUsage = "uso: concord-server clean-media [--apply] <pasta de UPLOADS_DIR>"

// cleanMedia atende `concord-server clean-media`: conta quantos arquivos já guardados dizem onde
// foram feitos e, com --apply, apaga isso deles. Pode rodar com o servidor no ar; Ctrl+C para
// depois do arquivo da vez, e rodar de novo continua.
func cleanMedia(args []string, out io.Writer) error {
	apply := len(args) > 0 && args[0] == "--apply"
	if apply {
		args = args[1:]
	}
	if len(args) != 1 || args[0] == "" || args[0][0] == '-' {
		return errors.New(cleanMediaUsage)
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()
	sum, err := scrub.Folder(ctx, args[0], apply)
	if err != nil && !errors.Is(err, context.Canceled) {
		return fmt.Errorf("clean-media: %w", err)
	}
	printMediaSummary(out, sum)
	switch {
	case err != nil:
		fmt.Fprintln(out, "Interrompido: a conta é só do que já tinha passado. Rode de novo para continuar.")
	case apply:
		fmt.Fprintln(out, "Limpo. O tamanho e a data dos arquivos não mudaram.")
	default:
		fmt.Fprintln(out, "Só contei, nada mudou. Para limpar, use --apply.")
	}
	return nil
}

// printMediaSummary: só números, nunca nome de arquivo nem lugar.
func printMediaSummary(out io.Writer, sum scrub.Summary) {
	fmt.Fprintf(out, "%-8s %10s %14s %16s\n", "formato", "arquivos", "com metadados", "com localização")
	for _, format := range slices.Sorted(maps.Keys(sum.Formats)) {
		count := sum.Formats[format]
		fmt.Fprintf(out, "%-8s %10d %14d %16d\n", format, count.Files, count.Metadata, count.Location)
	}
	if sum.Unfinished > 0 {
		fmt.Fprintf(out, "%d arquivos não puderam ser lidos ou gravados até o fim.\n", sum.Unfinished)
	}
}
