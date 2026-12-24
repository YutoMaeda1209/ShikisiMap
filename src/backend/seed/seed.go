// Package seed registers the first spots in an empty database.
package seed

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"

	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

//go:embed spots.json
var spotsJSON []byte

type featureCollection struct {
	Features []struct {
		ID         string `json:"id"`
		Properties struct {
			Name      string `json:"name"`
			Address   string `json:"address"`
			IsClosed  bool   `json:"isClosed"`
			YouTubeID string `json:"youtubeId"`
			Timestamp int    `json:"timestamp"`
		} `json:"properties"`
		Geometry struct {
			Coordinates [2]float64 `json:"coordinates"`
		} `json:"geometry"`
	} `json:"features"`
}

// ErrNotEmpty is returned when there are spots already. They are maintained on
// the site, so seeding again would undo changes.
var ErrNotEmpty = errors.New("the database already has spots")

// Run registers the spots of spots.json in a database without spots, and
// returns how many there are.
func Run(ctx context.Context, db *gorm.DB) (int, error) {
	var data featureCollection
	if err := json.Unmarshal(spotsJSON, &data); err != nil {
		return 0, fmt.Errorf("parse spots.json: %w", err)
	}

	spots := make([]models.Spot, 0, len(data.Features))
	for _, f := range data.Features {
		p := f.Properties
		spots = append(spots, models.Spot{
			ID:          f.ID,
			Name:        p.Name,
			Address:     p.Address,
			Location:    models.Point{Lng: f.Geometry.Coordinates[0], Lat: f.Geometry.Coordinates[1]},
			IsClosed:    p.IsClosed,
			Appearances: []models.Appearance{{YouTubeID: p.YouTubeID, Timestamp: p.Timestamp}},
		})
	}

	err := db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var count int64
		if err := tx.Model(&models.Spot{}).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			return ErrNotEmpty
		}
		return tx.Create(&spots).Error
	})
	return len(spots), err
}
