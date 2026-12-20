#!/bin/sh
# Rebuilds circuitlab.js from the four source files in src/.
cd "$(dirname "$0")"
{ echo "/* Circuit Lab for the Lab Journal. Built from src/*.js by build.sh; edit those files, not this one. */"; cat src/cl-core.js src/cl-run.js src/cl-ui.js src/cl-sims.js src/cl-figs.js; } > circuitlab.js
echo "built circuitlab.js ($(wc -c < circuitlab.js) bytes)"
