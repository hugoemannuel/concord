package music

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
)

const (
	audioFormat = "774/251/bestaudio"
	videoFormat = "bestvideo[height<=1080][vcodec^=avc1]/bestvideo[height<=1080]"
)

type YTDLP struct {
	bin     string
	cookies string
	potURL  string
	run     Runner
}

func NewYTDLP(bin, cookies, potURL string, run Runner) *YTDLP {
	return &YTDLP{bin: bin, cookies: cookies, potURL: potURL, run: run}
}

type ytFormat struct {
	VCodec string `json:"vcodec"`
	Height int    `json:"height"`
}

type ytThumb struct {
	URL string `json:"url"`
}

type ytInfo struct {
	ID         string     `json:"id"`
	URL        string     `json:"url"`
	Title      string     `json:"title"`
	Track      string     `json:"track"`
	Artist     string     `json:"artist"`
	Channel    string     `json:"channel"`
	Uploader   string     `json:"uploader"`
	Thumbnail  string     `json:"thumbnail"`
	Thumbnails []ytThumb  `json:"thumbnails"`
	Duration   *float64   `json:"duration"`
	IsLive     bool       `json:"is_live"`
	LiveStatus string     `json:"live_status"`
	AgeLimit   int        `json:"age_limit"`
	Formats    []ytFormat `json:"formats"`
	Entries    []ytInfo   `json:"entries"`
}

func (y *YTDLP) base() []string {
	args := []string{"--no-warnings", "--no-progress"}
	if y.cookies != "" {
		args = append(args, "--cookies", y.cookies)
	}
	if y.potURL != "" {
		args = append(args, "--extractor-args", "youtubepot-bgutilhttp:base_url="+y.potURL)
	}
	return args
}

func (y *YTDLP) json(ctx context.Context, args ...string) (*ytInfo, error) {
	stdout, stderr, err := y.run(ctx, y.bin, append(y.base(), args...)...)
	if err != nil {
		return nil, mapYTError(string(stderr), err)
	}
	var info ytInfo
	if err := json.Unmarshal(stdout, &info); err != nil {
		return nil, fmt.Errorf("%w: json do yt-dlp: %v", ErrUnavailable, err)
	}
	return &info, nil
}

func mapYTError(stderr string, err error) error {
	s := strings.ToLower(stderr)
	for _, p := range []string{"private video", "confirm your age", "age-restricted", "members-only", "inappropriate for some users"} {
		if strings.Contains(s, p) {
			return fmt.Errorf("%w: %s", ErrPrivate, strings.TrimSpace(stderr))
		}
	}
	if strings.Contains(s, "not a bot") {
		return fmt.Errorf("%w: %w: %s", ErrUnavailable, ErrRefused, strings.TrimSpace(stderr))
	}
	return fmt.Errorf("%w: %v: %s", ErrUnavailable, err, strings.TrimSpace(stderr))
}

// firstOf: o primeiro texto preenchido.
func firstOf(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}

// hasMovingImage: "Art Track" (canal "X - Topic") é capa fixa, sem vídeo de verdade. Sem a
// lista de formatos (resultado de busca) vale só o canal.
func (i ytInfo) hasMovingImage(channel string) bool {
	if strings.HasSuffix(channel, " - Topic") {
		return false
	}
	return len(i.Formats) == 0 || slices.ContainsFunc(i.Formats, func(f ytFormat) bool {
		return f.VCodec != "" && f.VCodec != "none" && f.Height > 0
	})
}

func (i ytInfo) thumbnail() string {
	last := ""
	if len(i.Thumbnails) > 0 {
		last = i.Thumbnails[len(i.Thumbnails)-1].URL
	}
	return firstOf(i.Thumbnail, last, "https://i.ytimg.com/vi/"+i.ID+"/hqdefault.jpg")
}

func toTrack(i ytInfo) Track {
	channel := firstOf(i.Channel, i.Uploader)
	var dur int64
	if i.Duration != nil {
		dur = int64(*i.Duration * 1000)
	}
	return Track{
		VideoID:    i.ID,
		Title:      firstOf(i.Track, i.Title),
		Artist:     firstOf(i.Artist, strings.TrimSuffix(channel, " - Topic")),
		Channel:    channel,
		Thumbnail:  i.thumbnail(),
		DurationMs: dur,
		IsLive:     i.IsLive || i.LiveStatus == "is_live" || i.LiveStatus == "is_upcoming",
		HasVideo:   i.hasMovingImage(channel),
	}
}

func (y *YTDLP) Resolve(ctx context.Context, url string) (Track, error) {
	info, err := y.json(ctx, "-J", "--skip-download", "--no-playlist", url)
	if errors.Is(err, ErrRefused) {
		if t, ok := y.resolveBySearch(ctx, url); ok {
			return t, nil
		}
	}
	if err != nil {
		return Track{}, err
	}
	if info.AgeLimit >= 18 {
		return Track{}, ErrPrivate
	}
	return toTrack(*info), nil
}

// entries filtra vídeos privados/apagados da lista (vêm sem duração).
func entries(info *ytInfo) []Track {
	var out []Track
	for _, e := range info.Entries {
		if e.ID == "" || e.Duration == nil {
			continue
		}
		t := toTrack(e)
		if t.IsLive {
			continue
		}
		out = append(out, t)
	}
	return out
}

func (y *YTDLP) Search(ctx context.Context, query string, n int) ([]Track, error) {
	info, err := y.json(ctx, "-J", "--flat-playlist", "ytsearch"+strconv.Itoa(n)+":"+query)
	if err != nil {
		return nil, err
	}
	return entries(info), nil
}

func (y *YTDLP) Playlist(ctx context.Context, url string, max int) (string, []Track, error) {
	info, err := y.json(ctx, "-J", "--flat-playlist", "--playlist-end", strconv.Itoa(max), url)
	if err != nil {
		return "", nil, err
	}
	return info.Title, entries(info), nil
}

func (y *YTDLP) download(ctx context.Context, format, suffix, videoID, dir string) (string, error) {
	return y.downloadURL(ctx, format, suffix, videoID, dir, videoURL(videoID))
}

// downloadURL baixa url para o arquivo de cache da faixa videoID.
func (y *YTDLP) downloadURL(ctx context.Context, format, suffix, videoID, dir, url string) (string, error) {
	args := append(y.base(), "-f", format, "--no-playlist",
		"-o", filepath.Join(dir, videoID+suffix+".%(ext)s"),
		"--print", "after_move:filepath", url)
	stdout, stderr, err := y.run(ctx, y.bin, args...)
	if err != nil {
		return "", mapYTError(string(stderr), err)
	}
	out := strings.TrimSpace(string(stdout))
	if out == "" {
		// yt-dlp saiu com 0 mas não imprimiu caminho (download filtrado/pulado)
		return "", fmt.Errorf("%w: yt-dlp não baixou nada", ErrUnavailable)
	}
	lines := strings.Split(out, "\n")
	return strings.TrimSpace(lines[len(lines)-1]), nil
}

func (y *YTDLP) DownloadAudio(ctx context.Context, videoID, dir string) (string, error) {
	return y.download(ctx, audioFormat, ".audio", videoID, dir)
}

func (y *YTDLP) DownloadVideo(ctx context.Context, videoID, dir string) (string, error) {
	return y.download(ctx, videoFormat, ".video", videoID, dir)
}
