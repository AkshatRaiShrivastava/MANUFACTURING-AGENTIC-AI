#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="${1:-$ROOT_DIR/client-delivery}"

if [[ "$OUTPUT_DIR" != /* ]]; then
  OUTPUT_DIR="$ROOT_DIR/$OUTPUT_DIR"
fi

rm -rf "$OUTPUT_DIR"
mkdir -p "$OUTPUT_DIR"

# The delivery contains the application only. The license-server source and
# every private signing key stay with MAI administrators.
rsync -a --no-perms --no-owner --no-group "$ROOT_DIR/" "$OUTPUT_DIR/" \
  --exclude='.git/' \
  --exclude='.codex/' \
  --exclude='.agents/' \
  --exclude='.venv/' \
  --exclude='backend/venv*/' \
  --exclude='frontend/node_modules/' \
  --exclude='frontend/dist/' \
  --exclude='license-server/' \
  --exclude='backend/licenses/*.lic' \
  --exclude='backend/licenses/installation_id.txt' \
  --exclude='backend/.env' \
  --exclude='.env' \
  --exclude='storage/*.pem' \
  --exclude='storage/licenses.json' \
  --exclude='storage/issued/' \
  --exclude='client-delivery/'

mkdir -p "$OUTPUT_DIR/backend/licenses"
cat > "$OUTPUT_DIR/backend/licenses/README.txt" <<'EOF'
This directory is intentionally empty in the client package.

Open the application at http://localhost:3000 and upload the .lic file supplied
by MAI on the license screen. The uploaded file is persisted by the deployment.
EOF

cat > "$OUTPUT_DIR/CLIENT_LICENSE_INSTRUCTIONS.md" <<'EOF'
# Client license activation

1. Start the supplied MAI deployment.
2. Open http://localhost:3000.
3. Upload the `.lic` file supplied by MAI.
4. After verification succeeds, sign in normally.

No license-server folder, private key, public-key environment variable, or other
license configuration is required on the client machine.
EOF

printf 'Client delivery created at %s\n' "$OUTPUT_DIR"
printf 'The customer must receive the signed .lic file separately.\n'
