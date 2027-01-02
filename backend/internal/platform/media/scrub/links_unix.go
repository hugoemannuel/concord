//go:build unix

package scrub

import (
	"io/fs"
	"syscall"
)

// seenLink: este arquivo já passou com outro nome (hard link)?
func seenLink(seen map[uint64]bool, info fs.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	if !ok || stat.Nlink < 2 {
		return false
	}
	again := seen[stat.Ino]
	seen[stat.Ino] = true
	return again
}
