#!/bin/bash
# Blender에 딸린 파이썬만 띄운다 (bpy가 필요 없는 그림 계산용)
PY="/c/Program Files/Blender Foundation/Blender 5.2/5.2/python/bin/python.exe"
PYTHONPATH="$(cygpath -w "$(cd "$(dirname "$0")/.." && pwd)/work/pylib")" "$PY" -X utf8 "$@"
