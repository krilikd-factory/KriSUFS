#!/bin/sh
# The marks of the VFS probe: an overlay of another module with an ordinary mount id is "?", the choice of
# the phone's owner, never "!"; with a SUSFS id it is aligned; a file that does not match its neighbours
# stays "!". The closing lines count the same lines as the WebUI does. All names are invented.
#   sh tests/probe_marks.sh [shell...]
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL probe marks ($S): $*" >&2; cat "$T/out" >&2; exit 1; }
S=setup; : >"$T/out"; P="$ROOT/diagnostics/vfs_probe.sh"
{ echo 'W=$1; FIND=$W/find; prog() { :; }; sep() { :; }; {'; sed -n '/^# Оверлеи модулей с обычным id/,/^sep$/p' "$P"; sed -n '/^} | tee /,/^sep$/p' "$P"; } >"$T/part"
f() { printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$@"; }
full() {
	f demotheme /product/overlay overlay 'KSU 0:60' /product/overlay 60 41 'A B' нет-записи 60 '71(да)' a.apk
	f demotheme /product/overlay overlay 'KSU 0:60' /product/overlay 60 41 'A B' нет-записи 60 '71(да)' b.apk
	f demo /system/etc overlay 'KSU 0:61' /system/etc 61 42 A нет-записи н/д '2000000003(да)' x.conf
	f demo /odm/etc f2fs 'dm 1:1' /odm/etc/y.conf 257 43 ' B' нет-записи 257 '300(да)' y.conf
	f demo /odm/lib overlay 'KSU 0:62' / 62 43 'A C' нет-записи 62 '400(НЕТ)' z.so
	f demo /vendor/etc overlay 'KSU 0:63' /vendor/etc 63 44 'A B' applied 63 '72(да)' w.conf
}
for S in ${*:-dash mksh busybox}; do
	command -v "$S" >/dev/null 2>&1 || continue
	sh_=$S; [ "$S" = busybox ] && sh_="busybox ash"
	full >"$T/find"; $sh_ "$T/part" "$T" >"$T/out" 2>&1 || fail "exit code"
	grep -q '^  ? \[demotheme\] /product/overlay/ — файлов: 2,' "$T/out" || fail "the overlay with an ordinary id"
	grep -q "Его сделал \[demotheme\], это не сбой KriSUSFS" "$T/out" || fail "whose mount it is"
	grep -q '^  · \[demo\] /system/etc/' "$T/out" || fail "an overlay with a SUSFS id"
	grep -q '^  · \[demo\] /vendor/etc/' "$T/out" || fail "an applied kstat"
	grep -q '^  ! \[demo\] /odm/etc/' "$T/out" && grep -q '^  ! \[demo\] /odm/lib/' "$T/out" || fail "real findings are lost"
	[ "$(grep -c '^  ! ' "$T/out")" = 2 ] && grep -q "^Итого: '!' — 2, '?' — 1\.$" "$T/out" || fail "the count"
	grep -q "^'?' — .*не сбой KriSUSFS" "$T/out" || fail "what ? means"
	[ "$(sort "$T/ovl")" = "$(printf '/product/overlay\tdemotheme')" ] || [ "$(wc -l <"$T/ovl")" = 2 ] || fail "overlays for the recommendations: $(cat "$T/ovl")"
	full | grep demotheme >"$T/find"; $sh_ "$T/part" "$T" >"$T/out" 2>&1; grep -q "^Итого: '!' — 0, '?' — 1\.$" "$T/out" || fail "nothing to worry about"
	if grep -q 'Пришлите' "$T/out"; then fail "a report is asked for without a finding"; fi
done
# the WebUI counts the same two marks
S=webui; grep -q 'text.match(/^ {2}! /gm)' "$ROOT/webroot/app.js" && grep -q 'text.match(/^ {2}\\? /gm)' "$ROOT/webroot/app.js" || fail "the WebUI counts other lines"
S=advice; if grep -rn 'Размонтировать модули» ВЫКЛ (' "$ROOT/diagnostics" >"$T/out"; then fail "a report still advises Umount modules OFF for everything"; fi
echo "PASS probe marks: an overlay of another module is a choice, not a fault, and the counts agree"
