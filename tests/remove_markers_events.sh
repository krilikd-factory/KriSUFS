#!/bin/sh
# Event filter regressions: unrelated inotify activity must not start a sweep.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
T=$(mktemp -d)
REAL_RM=$(command -v rm)
trap '"$REAL_RM" -rf "$T"' EXIT
fail() { echo "FAIL remove_markers_events: $*" >&2; exit 1; }
pass() { echo "PASS remove_markers_events: $*"; }

export SD="$T/sdcard"
export CALL_LOG="$T/rm.log"
mkdir -p "$SD" "$T/bin"
: > "$CALL_LOG"
cat > "$T/bin/rm" <<'EOF'
#!/bin/sh
printf '%s\n' "$*" >> "$CALL_LOG"
for arg in "$@"; do
  case "$arg" in
    -*) ;;
    "$SD"/*) ;;
    *) echo "unsafe rm argument: $arg" >&2; exit 90 ;;
  esac
done
EOF
chmod 755 "$T/bin/rm"
PATH="$T/bin:$PATH"
export PATH

sh "$ROOT/remove_markers.sh" CREATE watched com.example.unrelated
[ ! -s "$CALL_LOG" ] || fail "an unrelated package triggered removal"
pass "unrelated package events are ignored"

: > "$CALL_LOG"
sh "$ROOT/remove_markers.sh" CREATE watched me.weishu.kernelsu
[ "$(wc -l < "$CALL_LOG")" -eq 7 ] || fail "manager event did not produce exactly seven rm calls"
pass "a manager event runs the bounded sweep"

: > "$CALL_LOG"
sh "$ROOT/remove_markers.sh"
[ "$(wc -l < "$CALL_LOG")" -eq 7 ] || fail "boot invocation did not produce exactly seven rm calls"
for name in ..5.u.S me.weishu.kernelsu com.rifsxd.ksunext com.sukisu.ultra \
            com.sukisu.nova com.resukisu.resukisu com.resukisu.resukisu.dev; do
  grep -F "$name" "$CALL_LOG" >/dev/null || fail "missing target $name"
done
for area in data media obb; do
  grep -F "$SD/Android/$area/" "$CALL_LOG" >/dev/null || fail "missing Android/$area cleanup"
done
pass "boot sweep retains every marker, manager and storage area"

: > "$CALL_LOG"
sh "$ROOT/remove_markers.sh" CREATE watched ..5.u.S
[ "$(wc -l < "$CALL_LOG")" -eq 7 ] || fail "SUSFS marker event did not run the sweep"
pass "SUSFS marker events remain covered"

echo "remove_markers_events: OK"
