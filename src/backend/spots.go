package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

type appearance struct {
	YouTubeID string `json:"youtubeId"`
	Timestamp int    `json:"timestamp"`
}

type spot struct {
	ID          string       `json:"id"`
	Name        string       `json:"name"`
	Address     string       `json:"address"`
	Lat         float64      `json:"lat"`
	Lng         float64      `json:"lng"`
	IsClosed    bool         `json:"isClosed"`
	Appearances []appearance `json:"appearances"`
}

func newSpot(row models.Spot) spot {
	appearances := make([]appearance, 0, len(row.Appearances))
	for _, a := range row.Appearances {
		appearances = append(appearances, appearance{YouTubeID: a.YouTubeID, Timestamp: a.Timestamp})
	}
	return spot{
		ID:          row.ID,
		Name:        row.Name,
		Address:     row.Address,
		Lat:         row.Location.Lat,
		Lng:         row.Location.Lng,
		IsClosed:    row.IsClosed,
		Appearances: appearances,
	}
}

func (s *server) listSpots(c *gin.Context) {
	var rows []models.Spot
	err := s.db.WithContext(c.Request.Context()).
		Preload("Appearances", func(db *gorm.DB) *gorm.DB { return db.Order("created_at, id") }).
		Order("name, id").
		Find(&rows).Error
	if err != nil {
		internalError(c, err)
		return
	}
	spots := make([]spot, 0, len(rows))
	for _, row := range rows {
		spots = append(spots, newSpot(row))
	}
	c.JSON(http.StatusOK, spots)
}
