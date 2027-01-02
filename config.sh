# KriSUSFS configuration — sourced by the boot scripts and edited by the WebUI.
# 1 = on, 0 = off. Keep it lean: these are the toggles that actually move the
# needle for KernelSU + SUSFS root hiding. shellcheck shell=sh disable=SC2034
#
# DESIGN: surgical hiding through SUSFS, near-zero runtime cost.
#   Whom it covers is set per app in the root manager ("Umount modules"). Hidden paths and maps
#   (sus_path, sus_path_loop, sus_map) act only in apps with that switch ON and in isolated processes.
#   ON for apps that look for root (banks, payments, protected games); the price: module mounts are
#   taken away there, so such an app sees stock files. OFF for apps that need the files of a module
#   (launcher, System UI, apps a module changes, themes, fonts). Hiding sus mounts from the mount
#   lists, uname, boot parameters, SELinux and the getpriority() filter do not depend on it.

# ---- core hiding (on by default) -------------------------------------------
cfg_su_compat=1              # ksud: userspace su compatibility
cfg_kernel_umount=1         # ksud: kernel-side umount (isolated procs + apps with "Umount modules" on)
                            #   (left to KriZygisk when it is enabled: it owns this feature)
cfg_selinux_hide=1          # ksud: hide KernelSU's SELinux modifications
cfg_hide_sus_mounts=1       # susfs: hide sus mounts from non-root processes
cfg_avc_log_spoof=1         # ksud avc_spoof (+ susfs fallback): hide the 'su' avc domain
cfg_spoof_uname=1           # susfs: spoof uname() release/version, KMI-matched to
                            #   /proc/version. NOTE: susfs cannot spoof /proc/version
                            #   itself, so the kernel's -KRILIKD localversion stays
                            #   there; full-string cross-checks still see it. A/B this
                            #   with krilikd_ab.sh; the clean fix is kernel LOCALVERSION.
cfg_hide_data_adb=1         # susfs: hide /data/adb (the #1 app-visible root tell)
cfg_hide_ksu_dirs=1         # remove manager app dirs + ..5.u.S from /sdcard
cfg_hide_adb_socket=1       # hide /dev/socket/adbd
cfg_hide_tmp=1              # hide entries under /data/local/tmp: at boot, then new ones
                            #   as they appear (inotify; dot-name scratch files skipped)
cfg_stock_tmp=1             # /data/local/tmp as init makes it: owner shell, mode 0771 (put back for
                            #   real) and, when the folder was recreated and its inode is over
                            #   10000, a free low inode shown to apps (susfs sus_kstat). Nothing is
                            #   touched when the folder is stock already
cfg_hide_tool_traces=1      # hide leftovers of other root tools that detectors ask for by name
                            #   (Stryker, MIO, luckys, DNA, NoActive, Freezer, AppRetention, swap/gpu
                            #   configs under /data); only what exists, never deleted
cfg_hide_tool_uids=1        # susfs: a running root manager or root tool does not answer getpriority()
                            #   asked by another app for its UID. Without it an app finds a live UID
                            #   whose package it cannot see. More packages: custom_uid_filter.txt
cfg_hide_sdcard=1           # hide non-standard /sdcard/Android entries
cfg_hide_recovery=1         # hide custom-recovery folders on /sdcard (TWRP, OrangeFox, PBRP);
                            #   hidden with sus_path_loop, never deleted
cfg_hide_rom_traces=1       # hide custom-ROM leftovers apps can stat: /system/addon.d and
                            #   lineage/crdroid init scripts (init reads them as root, so
                            #   nothing breaks); a no-op on a stock ROM
cfg_hide_module_loops=1     # hide /proc/fs/{ext4,jbd2,f2fs}/loopN of loop devices backed
                            #   by a file under /data/adb (the modules image); APEX loops
                            #   are stock and stay visible

# ---- module & map hiding (on by default; capability-aware) ------------------
cfg_hide_zygisk_maps=1      # susfs: sus_map the stack's zygisk .so (KriZygisk et al.)
cfg_hide_module_mounts=1    # susfs: sus_mount the stack's own module/bind mounts
                            #   (only when the susfs CLI exposes add_sus_mount;
                            #    otherwise a safe no-op — never sus_path OEM files)
cfg_hide_oplusex_overlays=0 # OnePlus/ColorOS /system_ext/**/oplusex/com.oplus.* overlays that
                            #   Native Detector lists as "Inconsistent Mount". This is a STOCK
                            #   false positive — the same overlays show on NON-rooted OnePlus, so
                            #   it is not a stack trace. Leave it OFF. When set, it only
                            #   line-suppresses via add_sus_mount — ABSENT on the new-ABI (KSU-Next)
                            #   CLI, so a no-op there (an honest note is logged instead). NEVER hide
                            #   these with try_umount/sus_path: unmounting live oplus overlays breaks
                            #   ColorOS. It is harmless — the detector's OWN false positive (fixable
                            #   only detector-side); the kernel's mnt_id-based hiding does not orphan
                            #   these, so there is nothing to cure on-device. See utils.sh
                            #   hide_module_mounts.
cfg_hide_overlay_idmap=1    # sus_map the genuine framework-RRO idmaps
                            #   (…FrameworkOverlay….apk@idmap in /data/resource-cache, e.g.
                            #   GooglePermissionControllerFrameworkOverlay) + their backing .apk,
                            #   so a Native Detector reading its OWN /proc/self/maps stops reporting
                            #   "Found Injection". ON by default: these framework-RRO maps are the
                            #   most common source of that verdict, and the hide is view-only (the
                            #   mapping keeps working — susfs only drops the line from the app's maps
                            #   read), so there is no functional cost. Needs add_sus_map (present on
                            #   the new-ABI CLI; safe no-op otherwise).
cfg_hide_dex_maps=0         # cosmetic: sus_map the stack's own dex/odex/oat/vdex/art/jar so a
                            #   Native Detector reading its OWN /proc/self/maps (checkArtDexMaps) stops
                            #   flagging a foreign dex VMA. OFF: no confirmed app-visible dex leak from
                            #   this stack — defensive hardening of unproven value. Keys on dev+inode, so
                            #   it cannot catch dex via memfd/anon or an in-memory ClassLoader (a KriZygisk
                            #   loader concern). Needs add_sus_map (new-ABI CLI); safe no-op otherwise.

# ---- bootloader / property spoofing (on by default) ------------------------
cfg_spoof_props=1           # verified boot + ro.debuggable/secure/tags/keys...
cfg_spoof_patch_os=1        # ro.build.version.security_patch -> current
cfg_spoof_patch_vendor=1    # ro.vendor.build.security_patch -> current
cfg_spoof_cmdline=1         # susfs: /proc/bootconfig (GKI) or /proc/cmdline with the unlock
                            #   tells cleaned (verifiedbootstate orange/yellow -> green,
                            #   vbmeta.device_state unlocked -> locked, warranty_bit,
                            #   flash.locked, verifiedbooterror lines dropped). Nothing else
                            #   in the file changes; skipped when there is nothing to clean.
                            #   Not a property, so it is ours even next to KRINTEGRITY.

# ---- quality of life (on by default) ---------------------------------------
cfg_shrink_log=1            # shrink logcat ring buffer to 256K (small enough to
                            #   limit a scraper, large enough not to starve ASB logs)
cfg_disable_child_restrict=1 # disable phantom-process monitor restrictions
                            #   (left to AutoSystemBoost when it is enabled)
cfg_hide_oem_unlock=1       # hide the OEM-unlock toggle state

# ---- advanced (off by default) ---------------------------------------------
cfg_uid_filter=0            # susfs: priority uid filter for all apps (uid>=10000). Better left at 0:
                            #   launcher and media going silent is itself noticeable. When 1, it is
                            #   used instead of cfg_hide_tool_uids (the kernel keeps one list)
cfg_custom_uname=0          # use the two values below instead of auto uname
cfg_uname_release=default
cfg_uname_version=default
cfg_debug_log=0            # write susfs enable_log + KriSUSFS logs.txt

# ---- caches (filled automatically; do not edit) ----------------------------
CFG_YEAR=''
CFG_MONTH=''
CFG_DAY=''
CFG_UNAME_REL=''            # stable spoofed uname() release (KMI-matched to /proc/version)
CFG_UNAME_VER=''            # stable spoofed uname version
