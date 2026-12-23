package main

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

const (
	maxDisplayNameLength = 50

	pgForeignKeyViolation = "23503"
)

type me struct {
	ID             string   `json:"id"`
	DisplayName    string   `json:"displayName"`
	ProfilePublic  bool     `json:"profilePublic"`
	VisitedSpotIDs []string `json:"visitedSpotIds"`
}

func (s *server) findUser(ctx context.Context, id any) (me, error) {
	var u me
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, display_name, profile_public,
			ARRAY(SELECT DISTINCT spot_id::text FROM visits WHERE user_id = users.id)
		FROM users WHERE id = $1`, id,
	).Scan(&u.ID, &u.DisplayName, &u.ProfilePublic, &u.VisitedSpotIDs)
	return u, err
}

func (s *server) getMe(c *gin.Context) {
	u, err := s.findUser(c.Request.Context(), c.GetString(userIDKey))
	if err != nil {
		internalError(c, err)
		return
	}
	c.JSON(http.StatusOK, u)
}

func (s *server) updateMe(c *gin.Context) {
	var req struct {
		DisplayName   string `json:"displayName"`
		ProfilePublic bool   `json:"profilePublic"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		abort(c, http.StatusBadRequest, "malformed JSON")
		return
	}
	req.DisplayName = strings.TrimSpace(req.DisplayName)
	if n := utf8.RuneCountInString(req.DisplayName); n == 0 || n > maxDisplayNameLength {
		abort(c, http.StatusUnprocessableEntity, "displayName must have 1 to 50 characters")
		return
	}
	if _, err := s.pool.Exec(c.Request.Context(),
		`UPDATE users SET display_name = $2, profile_public = $3 WHERE id = $1`,
		c.GetString(userIDKey), req.DisplayName, req.ProfilePublic); err != nil {
		internalError(c, err)
		return
	}
	s.getMe(c)
}

func (s *server) addVisit(c *gin.Context) {
	spotID, ok := uuidParam(c, "spotId")
	if !ok {
		return
	}
	_, err := s.pool.Exec(c.Request.Context(), `
		INSERT INTO visits (user_id, spot_id)
		SELECT $1::uuid, $2::uuid
		WHERE NOT EXISTS (SELECT 1 FROM visits WHERE user_id = $1::uuid AND spot_id = $2::uuid)`,
		c.GetString(userIDKey), spotID)
	if pgErr, ok := errors.AsType[*pgconn.PgError](err); ok && pgErr.Code == pgForeignKeyViolation {
		abort(c, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *server) removeVisit(c *gin.Context) {
	spotID, ok := uuidParam(c, "spotId")
	if !ok {
		return
	}
	if _, err := s.pool.Exec(c.Request.Context(),
		`DELETE FROM visits WHERE user_id = $1 AND spot_id = $2`, c.GetString(userIDKey), spotID); err != nil {
		internalError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// getProfile returns what a user shares. A private profile looks the same as
// one that does not exist.
func (s *server) getProfile(c *gin.Context) {
	id, ok := uuidParam(c, "id")
	if !ok {
		return
	}
	u, err := s.findUser(c.Request.Context(), id)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !u.ProfilePublic) {
		abort(c, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"displayName": u.DisplayName, "visitedSpotIds": u.VisitedSpotIDs})
}
