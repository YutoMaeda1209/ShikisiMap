package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	_ "github.com/joho/godotenv/autoload"
	"github.com/pressly/goose/v3"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/migrations"
	"github.com/YutoMaeda1209/ShikisiMap/src/backend/seed"
)

func main() {
	db, err := openDB(os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	if err := migrate(db); err != nil {
		log.Fatal(err)
	}

	if len(os.Args) > 1 {
		if os.Args[1] != "seed" {
			log.Fatalf("unknown command %q", os.Args[1])
		}
		n, err := seed.Run(context.Background(), db)
		if err != nil {
			log.Fatal(err)
		}
		log.Printf("registered %d spots", n)
		return
	}

	s := newServer(db,
		strings.TrimSuffix(envOr("PUBLIC_ORIGIN", "http://localhost:5173"), "/"),
		os.Getenv("ADMIN_EMAIL"),
		os.Getenv("GOOGLE_OAUTH_CLIENT_ID"),
		os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET"))
	log.Fatal(http.ListenAndServe(envOr("LISTEN_ADDR", ":8080"), s.handler()))
}

func openDB(url string) (*gorm.DB, error) {
	return gorm.Open(postgres.Open(url), &gorm.Config{
		TranslateError: true,
		Logger: logger.New(log.Default(), logger.Config{
			SlowThreshold:             200 * time.Millisecond,
			LogLevel:                  logger.Warn,
			IgnoreRecordNotFoundError: true,
			// Keeps names and email addresses out of the log.
			ParameterizedQueries: true,
		}),
	})
}

// migrate runs the SQL migrations. GORM's AutoMigrate is not used, as it
// cannot create the extension, the triggers and the checks.
func migrate(db *gorm.DB) error {
	sqlDB, err := db.DB()
	if err != nil {
		return err
	}
	goose.SetBaseFS(migrations.FS)
	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	return goose.Up(sqlDB, ".")
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
