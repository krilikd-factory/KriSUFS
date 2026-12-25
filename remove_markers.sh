#!/system/bin/sh
# Removes the susfs "..5.u.S" marker and KernelSU-manager package dirs that leak
# onto /sdcard. Run directly and from inotifyd (args are ignored).
# shellcheck shell=sh
SD=/storage/emulated/0

# the susfs self-test marker
rm -rf "${SD}/..5.u.S" "${SD}/Android/data/..5.u.S" \
	"${SD}/Android/media/..5.u.S" "${SD}/Android/obb/..5.u.S" 2>/dev/null

# manager app data dirs (KernelSU and forks) that reveal root to a scanner
for pkg in me.weishu.kernelsu com.rifsxd.ksunext com.sukisu.ultra com.sukisu.nova \
           com.resukisu.resukisu com.resukisu.resukisu.dev; do
	rm -rf "${SD}/Android/data/${pkg}" "${SD}/Android/media/${pkg}" \
		"${SD}/Android/obb/${pkg}" 2>/dev/null
done
