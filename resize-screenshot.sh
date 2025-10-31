#!/bin/bash
# Usage: ./resize-screenshot.sh your-screenshot.png output-name.png

if [ $# -lt 2 ]; then
    echo "Usage: ./resize-screenshot.sh input.png output.png"
    exit 1
fi

sips -z 800 1280 "$1" --out "$2"
echo "Resized $1 to 1280x800 → $2"
