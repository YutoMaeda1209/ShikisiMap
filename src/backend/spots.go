package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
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

func (s *server) listSpots(c *gin.Context) {
	rows, err := s.pool.Query(c.Request.Context(), `
		SELECT s.id::text, s.name, s.address,
			ST_Y(s.location::geometry), ST_X(s.location::geometry), s.is_closed,
			COALESCE(jsonb_agg(jsonb_build_object('youtubeId', a.youtube_id, 'timestamp', a."timestamp")
				ORDER BY a.created_at, a.id) FILTER (WHERE a.id IS NOT NULL), '[]')
		FROM spots s LEFT JOIN appearances a ON a.spot_id = s.id
		GROUP BY s.id
		ORDER BY s.name, s.id`)
	if err != nil {
		internalError(c, err)
		return
	}
	spots, err := pgx.CollectRows(rows, pgx.RowToStructByPos[spot])
	if err != nil {
		internalError(c, err)
		return
	}
	c.JSON(http.StatusOK, spots)
}
