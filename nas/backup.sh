#!/bin/sh
# גיבוי של כל הנתונים: אחד מיד בהפעלה, ואחר כך כל לילה ב-03:00. נשמרים 60 הגיבויים האחרונים.
run() {
  f="/backups/balanz-$(date +%Y-%m-%d_%H%M).dump"
  if pg_dump -h db -U postgres -d balanz -Fc -f "$f.tmp"; then mv "$f.tmp" "$f"; echo "$(date) backup ok: $f"; else rm -f "$f.tmp"; echo "$(date) BACKUP FAILED"; fi
  ls -1t /backups/balanz-*.dump 2>/dev/null | tail -n +61 | xargs -r rm -f
}
sleep 20; run
while true; do
  h=$(date +%H | sed 's/^0//'); m=$(date +%M | sed 's/^0//'); s=$(date +%S | sed 's/^0//')
  wait=$(( ((27 - h) % 24) * 3600 - m * 60 - s ))
  [ "$wait" -le 0 ] && wait=$((wait + 86400))
  sleep "$wait"; run
done
