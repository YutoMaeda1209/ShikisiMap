package main

import (
	"fmt"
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
)

func main() {
	// distrolessのイメージにはcurlやwgetがないので、ヘルスチェックも自身で行う。
	if len(os.Args) == 3 && os.Args[1] == "healthcheck" {
		if err := checkHealth(os.Args[2]); err != nil {
			log.Fatal(err)
		}
		return
	}

	db, err := openDB(os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	if err := migrate(db); err != nil {
		log.Fatal(err)
	}

	s := newServer(db,
		strings.TrimSuffix(envOr("PUBLIC_ORIGIN", "http://localhost:5173"), "/"),
		strings.TrimSuffix(envOr("FRONTEND_URL", "http://localhost:5173"), "/"),
		os.Getenv("ADMIN_GOOGLE_SUB"),
		os.Getenv("GOOGLE_OAUTH_CLIENT_ID"),
		os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET"))
	log.Fatal(http.ListenAndServe(envOr("LISTEN_ADDR", ":8080"), s.handler()))
}

func checkHealth(url string) error {
	resp, err := http.Get(url)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("unhealthy: %s", resp.Status)
	}
	return nil
}

func openDB(url string) (*gorm.DB, error) {
	return gorm.Open(postgres.Open(url), &gorm.Config{
		TranslateError: true,
		Logger: logger.New(log.Default(), logger.Config{
			SlowThreshold:             200 * time.Millisecond,
			LogLevel:                  logger.Warn,
			IgnoreRecordNotFoundError: true,
			// ユーザーの名前などをログに残さない。
			ParameterizedQueries: true,
		}),
	})
}

// migrateはSQLのマイグレーションを実行する。
// GORMのAutoMigrateは、PostGIS拡張やトリガーを作成できないので使わない。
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
