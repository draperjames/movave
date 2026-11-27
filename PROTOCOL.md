# SMK37 surface protocol, version 1

Every frame is raw MIDI SysEx, with seven-bit values except the delimiters.

```text
F0 7D 53 4D <version> <opcode> <session-low> <session-high> <payload...> <checksum> F7
```

`7D` is the development manufacturer ID. The checksum negates the sum of
bytes from `7D` through the last payload byte modulo 128. Session is a
nonzero 14-bit integer in little-endian base 128. All numbers below are
decimal unless written in hex. Version 1 answers version 1 probes.
Unknown versions, malformed checksums, out-of-range values and mismatched
sessions are discarded. Product model and capabilities are returned in HELLO.

| Opcode | Direction | Payload |
| --- | --- | --- |
| 1 PROBE | Host → panel | Empty. Discovery and heartbeat |
| 2 EXIT | Host → panel | Empty. End the matching session |
| 3 STATE | Host → panel | revision, slot, mode, page, page count, transport, mute mask, solo mask, performance channel, flags |
| 4 TEXT | Host → panel | revision, field ID, up to 24 text bytes |
| 5 PADS | Host → panel | bank 0 (pads 1–8) or 1 (pads 9–16), then 8 × red, green, blue at 0–63 |
| 65 HELLO | Panel → host | model (1 Elite, 2 Pro), transport, capability mask (bits 0 input, 1 semantic LCD, 2 performance) |
| 66 TURN | Panel → host | encoder index 0–7, signed delta encoded as `64 + delta` |
| 67 FADER | Panel → host | fader index 0–3, position 0–127 |
| 68 ACTION | Panel → host | action, argument |

Transport 1 is USB and 2 is BLE. Slot and page are zero-based. Mode values
0–3 are Instrument, Mixer, Browser and Drums. Mixer masks use their low four
bits. Performance channel is a MIDI channel from 1 to 16. Channel 0 means
there is no unambiguous receive route. Flags bit 0 is set while Move's
transport is playing. Bit 1 selects the list layout, which draws fields
3–10 as full-width rows. Other bits are zero in version 1. Text fields 0 and 1 carry module and
preset names, field 2 carries mode or status, and fields 3–10 carry the eight
display cells. ASCII printable bytes carry the text. Byte 31 separates a
cell's label and formatted value. In the list layout a leading byte 30
marks the row under the cursor. An empty field clears its previous text.

| Action | Number | Argument |
| --- | ---: | --- |
| Select slot | 0 | 0–3 |
| Page step | 1 | 0 previous, 1 next |
| Component step | 2 | 0 previous, 1 next |
| Change mode | 3 | 0–3 |
| Select or click control | 4 | 0–7 |
| Toggle mute | 5 | 0–3 in Mixer |
| Toggle solo | 6 | 0–3 in Mixer |
| Shift | 7 | 0 released, 1 held |
| Transport | 8 | 0 Play/Stop, 1 Record |
| Overview | 9 | 1 Patch held, 0 released |

Transport taps Move's own Play or Record button. Move decides what the
press does, including count-in and the selected clip. The keyboard's
octave shift is local and never crosses the wire.

While Patch is held the keyboard sends Overview 1 and turns pads 1–4
into Select slot in every mode. Releasing it sends Overview 0. A press
shorter than 400 ms with no pad or encoder use also sends Change mode 0.
The host answers Overview with the list layout. PADS frames apply only
after a STATE and the pads go dark when the session ends.

Frames are limited to 36 MIDI bytes and 26 payload bytes. This fits 12
USB-MIDI events. A semantic update is fragmented by field into independently
checksummed frames. The transport reassembles individual MIDI frames. System
realtime bytes may interleave over USB. The host discards an unfinished
frame after 125 ms of silence before the next fragment. The firmware starts
the new revision from an empty presentation and accepts only matching fields.
The host sends changed fields, one per surface tick, and restates the full
presentation after 2 s. An isolated dropped field can therefore recover
without replaying stale edits.

The host probes every 600 ms while seeking and every 800 ms once present.
It declares loss after 2.6 s without a valid HELLO. The keyboard retains its
first answering transport until EXIT, physical link loss or 2.4 s without a
valid probe. A reconnect receives the full presentation. Firmware limits
nonessential outgoing input messages to an 8 ms minimum gap and coalesces
encoder and fader changes. The MIDI CC and note paths are standard channel
voice messages. Note ownership and sustain releases use their original
channels. Beta input events are live gestures and are not replayed on a new
session. A full deployment should validate loss behavior on each adapter.
