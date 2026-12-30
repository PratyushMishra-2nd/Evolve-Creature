#!/bin/bash
# Checks, tests and builds the physics in WSL. Usage: build.sh <this folder> <output .wasm>
set -eu
. ~/blood-env.sh
work=~/evolve-creature/body; mkdir -p $work; cp "$1"/*.blood $work/; cd $work
blood check; blood test --engine vm; blood build body --emit cdylib --target wasm32-unknown-unknown -o body.wasm
cp body.wasm "$2"
