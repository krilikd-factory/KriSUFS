# KriSUFS configuration — sourced by the boot scripts and edited by the WebUI.
# 1 = on, 0 = off. Keep it lean: these are the toggles that actually move the
# needle for KernelSU + SUSFS root hiding. shellcheck shell=sh disable=SC2034

# ---- core hiding (on by default) -------------------------------------------
cfg_su_compat=1              # ksud: userspace su compatibility
cfg_kernel_umount=1         # ksud: kernel-side umount of module mounts
cfg_selinux_hide=1          # ksud: hide KernelSU's SELinux modifications
cfg_hide_sus_mounts=1       # susfs: hide sus mounts from non-root processes
cfg_avc_log_spoof=1         # susfs: spoof avc denials (hide the 'su' domain)
cfg_spoof_uname=1           # susfs: spoof uname (kernel release/version)
cfg_hide_ksu_dirs=1         # remove manager app dirs + ..5.u.S from /sdcard
cfg_hide_adb_socket=1       # hide /dev/socket/adbd
cfg_hide_tmp=1              # hide entries under /data/local/tmp
cfg_hide_sdcard=1           # hide non-standard /sdcard/Android entries

# ---- bootloader / property spoofing (on by default) ------------------------
cfg_spoof_props=1           # verified boot + ro.debuggable/secure/tags/keys...
cfg_spoof_patch_os=1        # ro.build.version.security_patch -> current
cfg_spoof_patch_vendor=1    # ro.vendor.build.security_patch -> current

# ---- quality of life (on by default) ---------------------------------------
cfg_shrink_log=1            # shrink logcat ring buffer to 64K
cfg_disable_child_restrict=1 # disable phantom-process monitor restrictions
cfg_hide_oem_unlock=1       # hide the OEM-unlock toggle state

# ---- advanced (off by default) ---------------------------------------------
cfg_uid_filter=0            # susfs: priority uid filter for all apps (uid>=10000)
cfg_custom_uname=0          # use the two values below instead of auto uname
cfg_uname_release=default
cfg_uname_version=default
cfg_debug_log=0            # write susfs enable_log + KriSUFS logs.txt

# ---- date cache (filled automatically; do not edit) ------------------------
CFG_YEAR=''
CFG_MONTH=''
CFG_DAY=''
