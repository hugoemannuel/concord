package plugin

import (
	"gin-quickstart/backend/internal/permission"

	"github.com/google/uuid"
)

// checkServerID trata id que não é UUID como servidor onde o usuário não está.
func checkServerID(id string) error {
	if uuid.Validate(id) != nil {
		return permission.ErrNotMember
	}
	return nil
}

func checkPluginID(id string) error {
	if uuid.Validate(id) != nil {
		return ErrNotFound
	}
	return nil
}

func checkIDs(serverID, pluginID string) error {
	if err := checkServerID(serverID); err != nil {
		return err
	}
	return checkPluginID(pluginID)
}
