// Package seed registers the spots of spots.json in the database.
package seed

import (
	"context"
	_ "embed"
	"encoding/json"
	"fmt"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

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

// Run makes the spots in the database match spots.json and returns how many
// there are. Spots that are not in the file are left alone, because visits may
// refer to them.
func Run(ctx context.Context, db *gorm.DB) (int, error) {
	var data featureCollection
	if err := json.Unmarshal(spotsJSON, &data); err != nil {
		return 0, fmt.Errorf("parse spots.json: %w", err)
	}

	var (
		ids         []string
		spots       []models.Spot
		appearances []models.Appearance
	)
	for _, f := range data.Features {
		p := f.Properties
		ids = append(ids, f.ID)
		spots = append(spots, models.Spot{
			ID:       f.ID,
			Name:     p.Name,
			Address:  p.Address,
			Location: models.Point{Lng: f.Geometry.Coordinates[0], Lat: f.Geometry.Coordinates[1]},
			IsClosed: p.IsClosed,
		})
		appearances = append(appearances, models.Appearance{SpotID: f.ID, YouTubeID: p.YouTubeID, Timestamp: p.Timestamp})
	}

	err := db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"name", "address", "location", "is_closed"}),
		}).Create(&spots).Error; err != nil {
			return err
		}
		// Replaced rather than merged, so that a corrected timestamp does not
		// leave the old one behind.
		if err := tx.Where("spot_id IN ?", ids).Delete(&models.Appearance{}).Error; err != nil {
			return err
		}
		return tx.Create(&appearances).Error
	})
	return len(spots), err
}
