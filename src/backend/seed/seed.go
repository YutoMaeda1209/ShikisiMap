// Package seed registers the spots of spots.json in the database.
package seed

import (
	"context"
	_ "embed"
	"encoding/json"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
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
func Run(ctx context.Context, pool *pgxpool.Pool) (int, error) {
	var data featureCollection
	if err := json.Unmarshal(spotsJSON, &data); err != nil {
		return 0, fmt.Errorf("parse spots.json: %w", err)
	}

	batch := &pgx.Batch{}
	for _, f := range data.Features {
		p := f.Properties
		batch.Queue(`
			INSERT INTO spots (id, name, address, location, is_closed)
			VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6)
			ON CONFLICT (id) DO UPDATE SET
				name = EXCLUDED.name,
				address = EXCLUDED.address,
				location = EXCLUDED.location,
				is_closed = EXCLUDED.is_closed`,
			f.ID, p.Name, p.Address, f.Geometry.Coordinates[0], f.Geometry.Coordinates[1], p.IsClosed)
		// Replaced rather than merged, so that a corrected timestamp does not
		// leave the old one behind.
		batch.Queue(`DELETE FROM appearances WHERE spot_id = $1`, f.ID)
		batch.Queue(`INSERT INTO appearances (spot_id, youtube_id, "timestamp") VALUES ($1, $2, $3)`,
			f.ID, p.YouTubeID, p.Timestamp)
	}
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		return tx.SendBatch(ctx, batch).Close()
	})
	return len(data.Features), err
}
