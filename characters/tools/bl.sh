#!/bin/bash
# Blender를 배경에서 돌린다. 쓸모없는 줄은 뺀다:  bash tools/bl.sh tools/forge/build.py hero
"/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup --python-exit-code 1 -P "$1" -- "${@:2}" 2>&1 | grep -v -E "^Blender 5|^Blender quit|^Saved:|^$|^Time:|^ Time|Fra:|Info: |^Progress|Color management"
exit ${PIPESTATUS[0]}
