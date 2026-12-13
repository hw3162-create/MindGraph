#!/bin/sh
cd "$(dirname "$0")" || exit 1
if [ -x ./runtime/node ]; then exec ./runtime/node start-desktop.mjs; fi
exec node start-desktop.mjs
