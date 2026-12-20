#!/usr/bin/env sh
# Run the tests with coverage, then scan the project with SonarQube (dev only).
#
#   bun run sonar        (same as: sh sonarqube/scan.sh)
#
# Needs SONAR_TOKEN in sonarqube/.env: run `bun run sonar:setup` once to create it.
#
# The tests run BEFORE SonarQube starts on purpose: its JVM and Elasticsearch idle at about 2 GiB, and starting them
# first starves the test run on a memory-tight machine.
# Dashboard afterwards: http://localhost:${SONARQUBE_PORT:-9000}/dashboard?id=nata
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"

[ -f sonarqube/.env ] && . ./sonarqube/.env
SONAR_TOKEN=${SONAR_TOKEN:-}
SONARQUBE_PORT=${SONARQUBE_PORT:-9000}

if [ -z "$SONAR_TOKEN" ]; then
  echo "No SONAR_TOKEN in sonarqube/.env. Run: bun run sonar:setup" >&2
  exit 1
fi

echo "==> tests + coverage"
bun run test:coverage

echo "==> starting sonarqube (development profile)"
docker compose --profile development up -d --wait --wait-timeout 300 sonarqube

echo "==> scanning"
# The scanner runs as you, so .scannerwork is not left root-owned in the repo.
SONAR_TOKEN=$SONAR_TOKEN SONAR_USER="$(id -u):$(id -g)" \
  docker compose --profile development run --rm sonar-scanner

echo "==> done. Dashboard: http://localhost:${SONARQUBE_PORT}/dashboard?id=nata"
