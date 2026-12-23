package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	_ "github.com/joho/godotenv/autoload"
	"github.com/pressly/goose/v3"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/migrations"
	"github.com/YutoMaeda1209/ShikisiMap/src/backend/seed"
)

func main() {
	ctx := context.Background()

	pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	if err := migrate(pool); err != nil {
		log.Fatal(err)
	}

	if len(os.Args) > 1 {
		if os.Args[1] != "seed" {
			log.Fatalf("unknown command %q", os.Args[1])
		}
		n, err := seed.Run(ctx, pool)
		if err != nil {
			log.Fatal(err)
		}
		log.Printf("registered %d spots", n)
		return
	}

	s := newServer(pool,
		strings.TrimSuffix(envOr("PUBLIC_ORIGIN", "http://localhost:5173"), "/"),
		os.Getenv("GOOGLE_OAUTH_CLIENT_ID"),
		os.Getenv("GOOGLE_OAUTH_CLIENT_SECRET"))
	log.Fatal(http.ListenAndServe(envOr("LISTEN_ADDR", ":8080"), s.handler()))
}

func migrate(pool *pgxpool.Pool) error {
	db := stdlib.OpenDBFromPool(pool)
	defer db.Close()

	goose.SetBaseFS(migrations.FS)
	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	return goose.Up(db, ".")
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
