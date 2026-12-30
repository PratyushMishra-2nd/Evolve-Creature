#!/bin/bash
# Builds the physics from Git Bash on Windows.
here="/mnt/c$(pwd | sed 's|^/c||')"; MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu -e bash "$here/blood/build.sh" "$here/blood" "$here/src/body.wasm"
