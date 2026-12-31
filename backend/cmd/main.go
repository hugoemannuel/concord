package main

import (
	"context"
	"errors"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/platform/lifecycle"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Desligamento (SIGTERM): o processo novo só sobe depois que este sai, então
// cada espera aqui é tempo sem servidor.
const (
	// Requisições comuns em andamento (API, uploads) têm até isso para acabar;
	// o que sobrar é cortado. O TimeoutStopSec do systemd é bem maior.
	shutdownTimeout = 3 * time.Second
	// O 1012 sai na hora; isso é só o quanto se espera o "ok" de cada app
	// (um notebook que dormiu nunca responde).
	wsCloseTimeout = 500 * time.Millisecond
	// Quanto se espera os badges gravarem o que estava na memória.
	badgeFlushTimeout = 5 * time.Second
)

func main() {
	if done, err := offline(os.Args, os.Stdout); done {
		must(err, "")
		return
	}

	loadEnv()
	quietGin(os.Getenv(gin.EnvGinMode))

	// SIGTERM (systemctl restart/stop) ou Ctrl+C: desliga com calma (ver lifecycle.Run).
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()

	pgxTracer := apptrace.NewPGXTracer()
	db := openDatabase(pgxTracer)
	defer db.Close()
	// `concord-server migrate`: só aplica as migrations e sai. O deploy roda
	// assim com o binário antigo ainda no ar; se falhar, nada é reiniciado.
	if isSubcommand(os.Args, "migrate") {
		log.Println("migrations aplicadas")
		return
	}

	router, streams, readiness := newRouter(db)
	a := wire(ctx, db)
	a.registerRoutes(router)
	go a.ensureReadyBots()

	// HOST=127.0.0.1 quando há um proxy na frente (Caddy na VPS).
	ln := listen(os.Getenv("HOST") + ":" + envOr("PORT", "8080"))
	readiness.SetReady()

	srv := &http.Server{Handler: router, ReadHeaderTimeout: 10 * time.Second}
	err := lifecycle.Run(ctx, srv, ln, shutdownTimeout, func(ctx context.Context) {
		stop() // um segundo SIGTERM/Ctrl+C mata na hora
		readiness.SetStopping()
		streams.Interrupt()
		// Não tira ninguém das chamadas: o processo novo as recarrega do banco
		// e os clientes reconectam com o código 1012.
		wsCtx, cancel := context.WithTimeout(ctx, wsCloseTimeout)
		defer cancel()
		a.closeSockets(wsCtx)
	})
	// Os últimos pedidos já terminaram (ou foram cortados): o que falta das métricas.
	a.writeFinals()
	// Os badges gravam o último minuto e as maratonas em andamento (o ctx já
	// foi cancelado pelo SIGTERM); o db.Close do defer vem depois.
	must(finishShutdown(err, a.badgeDone, badgeFlushTimeout), "")
	log.Println("servidor desligado")
}

// quietGin: sem GIN_MODE, o gin sobe em modo de desenvolvimento e escreve no
// journal cada uma das ~700 rotas a cada início.
func quietGin(mode string) {
	if mode == "" {
		gin.SetMode(gin.ReleaseMode)
	}
}

// isSubcommand: `concord-server <name>`.
func isSubcommand(args []string, name string) bool {
	return len(args) > 1 && args[1] == name
}

// openDatabase conecta (esperando o Postgres, que pode subir depois do
// backend num boot da VPS) e aplica as migrations.
func openDatabase(tracer pgx.QueryTracer) *pgxpool.Pool {
	db, err := database.ConnectWithRetryTracer(os.Getenv("DATABASE_URL"), 30*time.Second, tracer)
	must(err, "")
	must(database.Migrate(db, findMigrationsDir()), "failed to run migrations")
	return db
}

// listen abre a porta. Com o socket do systemd (deploy/concord-server.socket)
// a porta fica aberta durante o reinício e as conexões esperam na fila; sem
// ele, a porta só abre com tudo pronto. Nos dois casos nada é atendido antes
// de pronto.
func listen(addr string) net.Listener {
	ln, activated, err := lifecycle.Listen(addr)
	if err != nil {
		log.Fatal(err)
	}
	suffix := ""
	if activated {
		suffix = " (socket do systemd)"
	}
	log.Printf("servidor pronto em %s%s", ln.Addr(), suffix)
	return ln
}

// must derruba o boot com o erro (prefixado por msg, se houver).
func must(err error, msg string) {
	if err == nil {
		return
	}
	if msg == "" {
		log.Fatal(err)
	}
	log.Fatalf("%s: %v", msg, err)
}

// finishShutdown: erro do lifecycle.Run tratado e espera dos badges.
func finishShutdown(runErr error, badgeDone <-chan struct{}, timeout time.Duration) error {
	if err := shutdownError(runErr); err != nil {
		return err
	}
	if !waitDone(badgeDone, timeout) {
		log.Println("desligamento: badges não terminaram de gravar a tempo")
	}
	return nil
}

// shutdownError: requisições cortadas no prazo do desligamento são esperadas
// (só vão para o log); qualquer outro erro é fatal.
func shutdownError(err error) error {
	if errors.Is(err, context.DeadlineExceeded) {
		log.Printf("desligamento: requisições ainda em andamento após %s foram cortadas", shutdownTimeout)
		return nil
	}
	return err
}

// waitDone espera done fechar por até timeout.
func waitDone(done <-chan struct{}, timeout time.Duration) bool {
	select {
	case <-done:
		return true
	case <-time.After(timeout):
		return false
	}
}
