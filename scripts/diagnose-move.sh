#!/usr/bin/env bash
set -euo pipefail
host="${1:-move.local}"
ssh -o BatchMode=yes -o ConnectTimeout=5 "$host" sh -s <<'REMOTE'
for probe in     'uname -a' 'cat /etc/os-release' 'lsusb' 'lspci -nn' 'rfkill list' 'lsmod'     'ls -la /sys/class/bluetooth' 'bluetoothctl --version' 'bluetoothctl list'     'btmgmt info' 'aconnect -l'     'ls -l /dev/snd/seq /run/dbus/system_bus_socket /var/run/dbus/system_bus_socket'     'ls -l /sys/bus/sdio/devices /sys/bus/serial/devices /sys/bus/usb/devices'     'cat /proc/device-tree/model'     'zcat /proc/config.gz | grep -E "CONFIG_(BT|SND_SEQUENCER)"'     'dmesg | grep -Ei "bluetooth|hci|brcm|uart|sdio|wifi|wlan|rfkill" | tail -100'
do
    printf '\n%s\n' "$probe"
    sh -c "$probe" 2>&1
done
REMOTE
