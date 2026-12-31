#!/bin/bash
# Removes ArmWriter Pro from Word on this Mac. Your documents are not changed.
rm -f "$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef/ArmWriterPro-{id}.xml"
echo "ArmWriter Pro was removed. Quit Word if it is open and start it again."
