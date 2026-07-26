#!/bin/zsh

cd "$(dirname "$0")" || exit 1

echo "Starting Ireland Safety Index Navigator..."
echo "Local URL: http://localhost:3000"
echo

npm run dev
