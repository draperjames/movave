# Bluetooth feasibility

Read-only SSH was attempted on November 26, 2026. `move.local` did not
resolve. The existing `movedevice` alias was unreachable or timed out across
retries. The board revision, actual wireless chip, HCI sysfs, kernel
configuration, BlueZ, D-Bus, ALSA sequencer support and USB or UART wiring
are unknown for this unit. The [diagnostic script](scripts/diagnose-move.sh)
contains the read-only inventory to collect when the device returns.

The dAVEBOx documentation reports that stock Move lacks an exposed Bluetooth
controller and BlueZ. Its radio helper checks for an HCI adapter in sysfs
and uses `bluetoothctl` on D-Bus. Its bridge subscribes to BlueZ's ALSA
sequencer clients on modified units. It passes channel voice, drops SysEx
and omits Schwung chain slots outside overtake on input. A native Schwung
surface would need to address all three parts of that path.
[dAVEBOx host reference](https://github.com/legsmechanical/dbxhost/blob/053309ef9832807876e83eedbe744741b244cbe6/docs/HOST_REFERENCE.md#bluetooth-le-midi-seq-midi-bridge)

## Wireless paths

1. **Single-jack USB BLE MIDI adapter.** This is the beta hardware target.
   The SMK37 is the BLE peripheral, the adapter is the central and
   Move sees one USB MIDI device on cable 2. Schwung upstream reports
   that a WIDI BLE dongle presents one USB MIDI jack. Validate two-way
   SysEx, performance and reconnect with the exact adapter revision.
   [Schwung USB-A findings](https://github.com/charlesvestal/schwung/blob/878f8a643bf05db39b4969ed5a2cbe2841967b8b/docs/E16_REMOTE.md#the-usb-a-limitation)
2. **USB HCI adapter.** First verify Linux can see the adapter. Move's
   panel USB-A socket is managed by XMOS. If the chosen BlueZ ALSA MIDI
   implementation omits two-way SysEx, use a userspace GATT bridge
   with BLE MIDI timestamps and reassembly.
3. **External BLE bridge.** A Pi or computer can own the radio. A Pi
   with a USB MIDI gadget could present one MIDI jack to Move. A
   network endpoint would require a Schwung receiver for control SysEx
   and performance MIDI with source ownership to avoid duplicate routing.

The native transport gate is an active HCI adapter and a path that delivers
both message types to Schwung. Verify explicit selection, optional bonding,
notifications and writes on service
`03B80E5A-EDE8-4B33-A751-6CE34EC4C700` and characteristic
`7772E5DB-3868-4112-A1A9-F2669D106BF3`, ALSA support, and notes held during
a disconnect. Scan/connect/forget settings belong with that native central.
No driver or device changes were made.
