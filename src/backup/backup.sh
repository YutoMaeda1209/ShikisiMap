#!/bin/sh
# DBをダンプし、resticで暗号化してR2に保存する。
set -eu

# 途中で失敗したダンプを保存しないよう、いったんファイルに書く。
dump=/tmp/shikisimap.dump
trap 'rm -f "$dump"' EXIT
pg_dump --format=custom --file="$dump"

# 10は保存先がまだ作られていないことを表す。
code=0
restic cat config > /dev/null || code=$?
if [ "$code" -eq 10 ]; then
  restic init
elif [ "$code" -ne 0 ]; then
  exit "$code"
fi

restic backup "$dump"
restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 12 --prune
