#!/bin/sh
# Puts the wall setup on the Raspberry Pi, from the Mac: sh pi/install.sh NAME (the user name on the Pi)
# It needs an SSH key at ~/.ssh/wallcalendar, and Chromium on the Pi. It can run again at any time.
set -eu
PI="${1:?Give your user name on the Pi: sh pi/install.sh NAME}@wallcalendar.local"
KEY="$HOME/.ssh/wallcalendar"
cd "$(dirname "$0")"

ssh -i "$KEY" "$PI" 'command -v chromium >/dev/null || { echo "Install Chromium on the Pi first."; exit 1; }
  rc=~/.config/labwc/rc.xml
  if [ -e "$rc" ] && ! grep -q autoEnableOutputs "$rc"; then echo "The Pi has its own $rc. Add autoEnableOutputs by hand."; exit 1; fi
  mkdir -p ~/.local/bin ~/.config/labwc'
scp -q -i "$KEY" wall-calendar wall-screen "$PI:.local/bin/"
scp -q -i "$KEY" rc.xml "$PI:.config/labwc/rc.xml"
# The desktop makes a stand-in screen when no screen is on yet. It stays on top of the real one, and touches land in the wrong place.
ssh -i "$KEY" "$PI" 'file=~/.config/labwc/environment
  touch "$file"
  grep -q "^LABWC_FALLBACK_OUTPUT=" "$file" || echo "LABWC_FALLBACK_OUTPUT=" >> "$file"'
# The desktop runs this file at each start. Add our lines once, and keep any other lines.
# wall-screen turns the screen on, so it starts again if it ever stops.
ssh -i "$KEY" "$PI" 'chmod +x ~/.local/bin/wall-calendar ~/.local/bin/wall-screen
  file=~/.config/labwc/autostart
  touch "$file"
  grep -q "wall-screen" "$file" || echo "/usr/bin/lwrespawn \$HOME/.local/bin/wall-screen >/dev/null 2>&1 &" >> "$file"
  grep -q "wall-calendar" "$file" || echo "\$HOME/.local/bin/wall-calendar >/dev/null 2>&1 &" >> "$file"
  cat "$file"'
echo 'Ready. It works from the next start of the Pi.'
