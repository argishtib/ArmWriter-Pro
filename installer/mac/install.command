#!/bin/bash
# Installs ArmWriter Pro for Word on this Mac by copying its manifest to the folder Word reads.
cd "$(dirname "$0")" || exit 1
folder="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef"

if [ ! -d "$HOME/Library/Containers/com.microsoft.Word" ]; then
  echo "Word was not found, or it has never been opened on this Mac."
  echo "Open Word once, close it, and run this again."
  exit 1
fi

mkdir -p "$folder" && cp "manifest.xml" "$folder/ArmWriterPro-{id}.xml" || {
  echo "The file could not be copied. See 'Read me first.txt' for the manual steps."
  exit 1
}
echo "ArmWriter Pro is installed."
echo "Quit Word if it is open and start it again. Then choose Home > Add-ins > ArmWriter Pro."
