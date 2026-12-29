#!/bin/sh
# wait_sdcard (utils.sh): sleeps on the unlock property via `resetprop -w`, never calls it
# once the property is set, and falls back to the 2 s check where resetprop has no -w.
#   sh tests/sdcard_wait.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL sdcard wait: $*" >&2; exit 1; }
mkdir -p "$T/bin"
cat >"$T/bin/getprop" <<'S'
#!/bin/sh
cat "$PROPS/$1" 2>/dev/null || true
S
cat >"$T/bin/resetprop" <<'S'
#!/bin/sh
echo "$*" >>"$RP_LOG"
[ "${RP_MODE:-event}" = old ] && exit 1      # an old resetprop: no -w
[ "$1" = -w ] || exit 2
printf true >"$PROPS/$2"; mkdir -p "$SD/Android"; exit 0   # the unlock: property, then storage
S
chmod +x "$T/bin/getprop" "$T/bin/resetprop"
export PATH="$T/bin:$PATH" PROPS="$T/props" RP_LOG="$T/rp" SD="$T/sd"
run() { rm -rf "$SD" "$PROPS"; mkdir -p "$SD" "$PROPS"; : >"$RP_LOG"
	( cfg_debug_log=0; . "$ROOT/utils.sh"; wait_sdcard "$SD" ); }

# locked phone, resetprop with -w: one blocking call, no polling needed
start=$(date +%s); run || fail "event path did not see /sdcard"
[ "$(cat "$RP_LOG")" = "-w sys.user.0.ce_available" ] || fail "resetprop not called as -w <prop>: $(cat "$RP_LOG")"
[ $(( $(date +%s) - start )) -lt 2 ] || fail "event path still slept in the 2 s loop"

# property already set (unlocked earlier): -w must not be called, it could wait for a change forever
rm -rf "$SD" "$PROPS"; mkdir -p "$SD/Android" "$PROPS"; printf true >"$PROPS/sys.user.0.ce_available"; : >"$RP_LOG"
( cfg_debug_log=0; . "$ROOT/utils.sh"; wait_sdcard "$SD" ) || fail "mounted /sdcard not seen"
[ ! -s "$RP_LOG" ] || fail "resetprop called although /sdcard was there"
rm -rf "$SD/Android"; ( sleep 1; mkdir -p "$SD/Android" ) &
( cfg_debug_log=0; . "$ROOT/utils.sh"; wait_sdcard "$SD" ) || fail "set property: fallback loop missed /sdcard"
wait
[ ! -s "$RP_LOG" ] || fail "resetprop -w called while the property was already set"

# old resetprop without -w: the 2 s check finds /sdcard
export RP_MODE=old
rm -rf "$SD" "$PROPS"; mkdir -p "$SD" "$PROPS"; : >"$RP_LOG"
( sleep 1; mkdir -p "$SD/Android" ) &
( cfg_debug_log=0; . "$ROOT/utils.sh"; wait_sdcard "$SD" ) || fail "fallback did not see /sdcard"
wait
echo "PASS sdcard wait: property event, set property and no -w fallback"
