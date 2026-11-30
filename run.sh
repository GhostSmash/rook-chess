#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-8000}"
echo "Rook: http://localhost:$PORT"
exec python3 -m http.server "$PORT"
