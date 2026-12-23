package main

import (
	"log"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/endpoints"
)

type server struct {
	pool         *pgxpool.Pool
	publicOrigin string
	oauth        *oauth2.Config
	userInfoURL  string
}

func newServer(pool *pgxpool.Pool, publicOrigin, clientID, clientSecret string) *server {
	return &server{
		pool:         pool,
		publicOrigin: publicOrigin,
		oauth: &oauth2.Config{
			ClientID:     clientID,
			ClientSecret: clientSecret,
			Endpoint:     endpoints.Google,
			RedirectURL:  publicOrigin + "/api/auth/google/callback",
			Scopes:       []string{"openid", "email", "profile"},
		},
		userInfoURL: "https://openidconnect.googleapis.com/v1/userinfo",
	}
}

func (s *server) secureCookies() bool {
	return strings.HasPrefix(s.publicOrigin, "https://")
}

func (s *server) handler() http.Handler {
	r := gin.Default()
	api := r.Group("/api")
	api.GET("/healthz", s.health)
	api.GET("/spots", s.listSpots)
	api.GET("/users/:id", s.getProfile)
	api.GET("/auth/google/login", s.login)
	api.GET("/auth/google/callback", s.loginCallback)

	private := api.Group("", s.requireUser)
	private.DELETE("/session", s.logout)
	private.GET("/me", s.getMe)
	private.PATCH("/me", s.updateMe)
	private.PUT("/me/visits/:spotId", s.addVisit)
	private.DELETE("/me/visits/:spotId", s.removeVisit)

	return http.NewCrossOriginProtection().Handler(r)
}

func (s *server) health(c *gin.Context) {
	if err := s.pool.Ping(c.Request.Context()); err != nil {
		abort(c, http.StatusServiceUnavailable, "db unavailable")
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

func abort(c *gin.Context, status int, message string) {
	c.AbortWithStatusJSON(status, gin.H{"error": message})
}

func internalError(c *gin.Context, err error) {
	log.Printf("%s %s: %v", c.Request.Method, c.FullPath(), err)
	abort(c, http.StatusInternalServerError, "internal error")
}

// uuidParam reads a UUID from the path. It answers 404 when it is malformed,
// as nothing can exist under such an ID.
func uuidParam(c *gin.Context, name string) (id pgtype.UUID, ok bool) {
	if err := id.Scan(c.Param(name)); err != nil {
		abort(c, http.StatusNotFound, "not found")
		return id, false
	}
	return id, true
}
