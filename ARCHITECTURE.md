# Architecture

```mermaid
flowchart LR
    Panel["SMK37 scanner"] --> Firmware["SMK37 remote controller"]
    Firmware --> LCD["SMK37 LCD"]
    Firmware <-->|"USB MIDI or BLE MIDI via adapter"| XMOS["Move USB-A / XMOS"]
    XMOS <-->|"private SysEx on cable 2"| Shim["Schwung shim"]
    XMOS -->|"MIDI channel voice"| Slots["Schwung slot routing"]
    Shim <-->|"surface events and feedback"| Driver["Schwung shadow UI"]
    Driver <--> Params["Shared surface, parameter, mixer and picker code"]
    Params <--> Slots
```

Firmware uses the official Open APP and the model-specific board scanner, LCD
driver, USB MIDI and BLE SDK. The physical build boots into controller mode
and leaves the SDK's standalone engine out of the performance path. The web
preview retains the upstream standby instrument controls. The stock firmware
and recovery packages remain separate. The remote firmware reads panel events
in the SDK control task. A bounded single-producer queue transfers SysEx
from the SDK MIDI callback to the control task. The LCD uses the stock DMA
band painter and marks only changed bands. Performance MIDI sends precede
surface output, held notes retain their original channel and held controls
are reset on link loss.

Schwung is authoritative for slot, module, preset and mixer state. The beta
is an external surface registered alongside E16 and EC4. It uses their common
focus, controller binding, parameter formatters, Custom layout and mixer.
The existing module picker owns selection and feedback gating. The shim
claims only the SMK37 SysEx family. Channel voice events follow the configured
slot receive-channel routing. Discovery, metadata, disk scans, parameter
presentation and display output run on the shadow UI side of the shim.

The two endpoints share one semantic protocol over MIDI. The native Move
implementation uses its existing USB-A path. Direct USB and a class-compliant
BLE MIDI adapter use that same path. In the adapter topology the SMK37 sees
a BLE link and the Move sees one USB-MIDI device. The reported transport is
the keyboard-side link. The adapter firmware must carry SysEx in both directions.

RemoteFM1's HELLO, single link ownership and bounded queues informed the
design. Its host/firmware direction and pixel-oriented display contract
would require a second surface UI on Move. E16's transport and lifecycle
abstractions are reused with a distinct device family and semantic feedback.
No RemoteFM1 or dAVEBOx code enters the beta deliverables.

The upstream revisions are pinned in [sources.tsv](sources.tsv). Schwung
and dbxhost are MIT. RemoteFM1 separates MPL-2.0 firmware and GPL host
components, while RemoteFM14Move is MPL-2.0. The port guide's prose is
CC BY-NC 4.0. The wiki is CC BY-SA 4.0 and explicitly marked code sketches
are CC0. The Open APP uses GPLv3 with an SDK linking permission. The matching
runtime archives and vendor recovery images carry their own terms. Keep the
vendor notices and corresponding APP source with any distributed firmware.
The local beta only packages SDK components distributed by M-VAVE in its kit.

The local JIANT and Shrub ports supply a known PI32 Linux compiler route,
Elite layout checks and recovery context. Their board code and flash layout
are separate from the official Open SDK. The original FM-1 build remains
outside this project because the Open SDK target is SMK37.
