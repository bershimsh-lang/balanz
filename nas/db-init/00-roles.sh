#!/bin/sh
# תפקידים במסד: anon/authenticated לבקשות, authenticator ל-PostgREST, gateway_svc לשירות הכניסה.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
create role anon nologin;
create role authenticated nologin;
create role gateway_svc nologin;
create role authenticator login noinherit password '${PGRST_DB_PASSWORD}';
grant anon, authenticated, gateway_svc to authenticator;
SQL
