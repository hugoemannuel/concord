package apmobs

import (
	"cmp"
	"regexp"
	"strings"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

const (
	maxWindowsBatch = 30
	maxSamplesBatch = 10
	// minSampleMs: só o desenho que perde um quadro vira exemplo. Os rápidos eram
	// 96% das linhas (480 mil por dia, 287 MB em 4 dias) e o painel só mostra os
	// mais lentos.
	minSampleMs    = 16.0
	maxRoutePatLen = 80
	maxSegmentLen  = 32
	// maxVersions: versões diferentes gravadas por dia. A versão é texto que o
	// app manda; passou do teto, tudo o mais vira otherVersion.
	maxVersions = 40
	// Tetos por lote (o app manda de 2 em 2 min): número absurdo estouraria a
	// coluna e faria falhar o minuto de todo mundo.
	maxRenders   = 100_000
	maxRenderMs  = 60_000.0
	maxTotalMs   = 3_600_000.0
	otherVersion = "outra"
	otherTarget  = "outro"
)

var allowedScreens = map[string]bool{
	"AppShell":      true,
	"Chat":          true,
	"Friends":       true,
	"ServerSidebar": true,
	"CallOverlay":   true,
	"AdminPanel":    true,
	"Observability": true,
	"Settings":      true,
	"Profile":       true,
	"Improvements":  true,
}

var allowedTargets = map[string]bool{"desktop": true, "web": true, "android": true}

var versionPattern = regexp.MustCompile(`^\d{1,4}(\.\d{1,4}){1,3}(-[0-9a-z.]{1,16})?$`)

// versionGuard limita quantas versões diferentes entram na tabela por dia.
type versionGuard struct {
	mu   sync.Mutex
	day  time.Time
	seen map[string]bool
}

func (g *versionGuard) label(raw string, now time.Time) string {
	version := strings.ToLower(strings.TrimSpace(raw))
	if !versionPattern.MatchString(version) {
		return otherVersion
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	if day := now.Truncate(24 * time.Hour); !day.Equal(g.day) {
		g.day, g.seen = day, map[string]bool{}
	}
	if !g.seen[version] && len(g.seen) >= maxVersions {
		return otherVersion
	}
	g.seen[version] = true
	return version
}

func sanitizeRenderBatch(b RenderBatchInput, version string, now time.Time) ([]RenderWindow, []RenderSample) {
	target := sanitizeTarget(b.Target)
	return sanitizeWindows(b.Windows, target, version, now), sanitizeSamples(b.Samples, target, version, now)
}

func sanitizeWindows(in []RenderWindowInput, target, version string, now time.Time) []RenderWindow {
	out := make([]RenderWindow, 0, min(len(in), maxWindowsBatch))
	for _, w := range in {
		if len(out) >= maxWindowsBatch {
			break
		}
		if !isKnownRender(w.Screen, w.Phase) || w.Renders <= 0 {
			continue
		}
		renders := clamp(w.Renders, maxRenders)
		out = append(out, RenderWindow{
			WindowAt: now.Truncate(time.Minute), Screen: w.Screen, Phase: w.Phase, Target: target, AppVersion: version,
			Renders: renders, SlowRenders: clamp(w.SlowRenders, renders),
			TotalMs: clamp(w.TotalMs, maxTotalMs), BaseTotalMs: clamp(w.BaseTotalMs, maxTotalMs),
			MaxMs: clamp(w.MaxMs, maxRenderMs), Buckets: normalizeBuckets(w.Buckets, len(apptrace.RenderBounds)+1),
		})
	}
	return out
}

func sanitizeSamples(in []RenderSampleInput, target, version string, now time.Time) []RenderSample {
	out := make([]RenderSample, 0, min(len(in), maxSamplesBatch))
	for _, s := range in {
		if len(out) >= maxSamplesBatch {
			break
		}
		if !isKnownRender(s.Screen, s.Phase) || s.ActualMs < minSampleMs {
			continue
		}
		out = append(out, RenderSample{
			CapturedAt: now, Screen: s.Screen, Phase: s.Phase,
			ActualMs: clamp(s.ActualMs, maxRenderMs), BaseMs: clamp(s.BaseMs, maxRenderMs),
			RoutePattern: sanitizeRoutePattern(s.RoutePattern), Target: target, AppVersion: version,
		})
	}
	return out
}

func isKnownRender(screen, phase string) bool {
	return allowedScreens[screen] && (phase == "mount" || phase == "update")
}

func sanitizeTarget(raw string) string {
	target := strings.ToLower(strings.TrimSpace(raw))
	if !allowedTargets[target] {
		return otherTarget
	}
	return target
}

// sanitizeRoutePattern: o app já manda o endereço sem ids, mas quem garante é o
// servidor. Sem busca nem âncora, e pedaço com número ou comprido vira ":id".
func sanitizeRoutePattern(raw string) string {
	path, _, _ := strings.Cut(strings.TrimSpace(raw), "?")
	path, _, _ = strings.Cut(path, "#")
	segments := strings.Split(path, "/")
	for i, s := range segments {
		if len(s) > maxSegmentLen || strings.ContainsAny(s, "0123456789") {
			segments[i] = ":id"
		}
	}
	return cut(strings.Join(segments, "/"), maxRoutePatLen)
}

func normalizeBuckets(in []int64, size int) []int64 {
	out := make([]int64, size)
	for i := 0; i < size && i < len(in); i++ {
		out[i] = clamp(in[i], maxRenders)
	}
	return out
}

func clamp[T cmp.Ordered](v, limit T) T {
	var zero T
	return max(zero, min(v, limit))
}

// cut corta em até maxLen bytes sem deixar uma letra pela metade (o Postgres
// recusa texto inválido).
func cut(s string, maxLen int) string {
	if len(s) > maxLen {
		s = s[:maxLen]
	}
	return strings.ToValidUTF8(s, "")
}
