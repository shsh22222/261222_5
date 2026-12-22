#!/bin/sh
# 6ステージを並列に探索する (要: python3 -m http.server 8123)
cd "$(dirname "$0")/.." && for i in 0 1 2 3 4 5; do node tools/solve.js $i & done; wait
