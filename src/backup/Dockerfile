FROM restic/restic:0.20.0
# pg_dumpはサーバーと同じかそれより新しいメジャーバージョンでないと動かない。
RUN apk add --no-cache postgresql18-client
COPY backup.sh /usr/local/bin/backup
# 毎日4時 (日本時間)。crondのログではなくコンテナのログに出力する。
RUN chmod +x /usr/local/bin/backup && echo '0 19 * * * backup > /proc/1/fd/1 2>&1' > /etc/crontabs/root
ENTRYPOINT ["crond", "-f"]
