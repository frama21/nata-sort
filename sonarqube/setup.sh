#!/usr/bin/env bash
# One-time (and safe to repeat) SonarQube setup for local analysis: starts the server, replaces the default
# admin/admin password with a random one, creates a User Token and starts the MCP server.
#
#   bun run sonar:setup
#
# Writes (both gitignored): sonarqube/.env (SONAR_ADMIN_PASSWORD, SONAR_TOKEN, read by scan.sh and export-issues.ts)
# and the root .env (SONAR_TOKEN, read by the compose services). A filled SONAR_TOKEN is never regenerated.
# Needs: docker compose v2, openssl, curl.
set -euo pipefail

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"

for bin in docker openssl curl; do
  command -v "$bin" >/dev/null || { echo "error: '$bin' not found" >&2; exit 1; }
done
docker compose version >/dev/null 2>&1 || { echo "error: docker compose v2 required" >&2; exit 1; }

get() { grep -m1 "^$1=" "$2" 2>/dev/null | cut -d= -f2- || true; }
set_kv() { # KEY VALUE FILE: replace in place, or append
  touch "$3"
  if grep -q "^$1=" "$3"; then
    KEY=$1 VAL=$2 awk 'BEGIN{FS=OFS="="} $1==ENVIRON["KEY"]{print $1,ENVIRON["VAL"];next}1' "$3" >"$3.tmp" && mv "$3.tmp" "$3"
  else
    printf '%s=%s\n' "$1" "$2" >>"$3"
  fi
  chmod 600 "$3"
}

[ -f sonarqube/.env ] || { cp sonarqube/.env.example sonarqube/.env; echo "created sonarqube/.env"; }
[ -f .env ] || { touch .env; chmod 600 .env; echo "created .env"; }

PORT=$(get SONARQUBE_PORT sonarqube/.env); PORT=${PORT:-9000}
URL=http://localhost:$PORT

docker compose --profile development up -d --wait --wait-timeout 300 sonarqube

token=$(get SONAR_TOKEN sonarqube/.env)
if [ -z "$token" ]; then
  admin_pw=$(get SONAR_ADMIN_PASSWORD sonarqube/.env); admin_pw=${admin_pw:-admin}
  if [ "$admin_pw" = admin ]; then
    new_pw="$(openssl rand -base64 24 | tr -d '/+=\n')Aa1-"
    if curl -fsS -u admin:admin -X POST "$URL/api/users/change_password" \
         -d login=admin -d previousPassword=admin --data-urlencode "password=$new_pw" >/dev/null; then
      admin_pw=$new_pw
      set_kv SONAR_ADMIN_PASSWORD "$admin_pw" sonarqube/.env
    fi
  fi
  curl -s -u "admin:$admin_pw" -X POST "$URL/api/user_tokens/revoke" -d name=nata-dev >/dev/null || true
  token=$(curl -fsS -u "admin:$admin_pw" -X POST "$URL/api/user_tokens/generate" \
            -d name=nata-dev -d type=USER_TOKEN 2>/dev/null | sed -n 's/.*"token":"\([^"]*\)".*/\1/p' || true)
  if [ -n "$token" ]; then
    set_kv SONAR_TOKEN "$token" sonarqube/.env
    echo "generated a SonarQube user token"
  else
    echo "warning: no token created (the admin password was changed earlier?). Create one in the UI ($URL, My Account >" \
         "Security, type User Token), put it in SONAR_TOKEN in sonarqube/.env and run this again." >&2
  fi
fi
[ -n "$token" ] && set_kv SONAR_TOKEN "$token" .env

docker compose --profile development up -d --wait --wait-timeout 120 sonarqube-mcp

MCP_PORT=$(get SONARQUBE_MCP_PORT sonarqube/.env); MCP_PORT=${MCP_PORT:-8081}
cat <<EOF

SonarQube   $URL   (user: admin, password: SONAR_ADMIN_PASSWORD in sonarqube/.env)
MCP server  http://127.0.0.1:$MCP_PORT/mcp
Next        bun run sonar, then bun run sonar:export (see sonarqube/README.md for the Claude Code client setup)
EOF
