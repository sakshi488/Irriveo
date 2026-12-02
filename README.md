# Irriveo — Growing Green, Saving Blue
*(formerly Smart Canal Irrigation System / Smart Irrigation Assistant)*
SYNERGY 2026 — *IoT-Based Smart Canal Water Distribution and Automated Gate Control System*

Frontend dashboard reading **ThingSpeak channel 3551413** (live ESP32 data). No demo data: if ThingSpeak can't be reached, the page says so.

## Run
Open the folder in VS Code → install **Live Server** → right-click `index.html` → Open with Live Server.
(Or: `python3 -m http.server 8000`, then `http://localhost:8000`.)

## Configure (`config.js`, git-ignored; template: `config.example.js`)
| Setting | Meaning |
|---|---|
| `readApiKey` | ThingSpeak → channel → API Keys → **Read API Key**. Empty for a public channel. Never put the Write key here. |
| `refreshSeconds` | Page refresh (min 15). ESP32 uploads ~every 20 s. |
| `staleAfterMinutes` | Newest entry older than this = "Old data" (dimmed, banner), never shown as live. |
| `irrigationThreshold` | Raw ADC threshold from the ESP32 code (2500); drawn as a red mark on moisture bars. |
| `irrigationNeededWhen` | `"above"` or `"below"` — **set only after checking your ESP32 logic.** `null` = no irrigation suggestion shown. |
| `canalReferenceCm` | Distance from the ultrasonic sensor to the canal bottom. `null` = only "Water Surface Distance" is shown. If set, `Water level = reference − distance` is added (and rejected if distance > reference). |

**Security:** the key in a frontend file is visible to anyone who opens the site. Fine for local development; for deployment use a backend that holds the key, or a public channel.

## Field mapping (in `sensorConfig`, top of `script.js`)
| ThingSpeak | Dashboard | Unit shown |
|---|---|---|
| field1 | Air Humidity | % |
| field2 | Temperature | °C |
| field3 / field4 | Field 1 — Moisture 1A / 1B | raw ADC |
| field5 / field6 | Field 2 — Moisture 2A / 2B | raw ADC |
| field7 | Canal — Water Surface Distance | cm |
| field8 | Canal — Water Flow | L/min |

## Behaviour
- All eight values come from the same latest entry (`feeds.json?results=1`). Missing field → "No reading" (never 0). Out-of-range → "Invalid reading" (moisture 0–4095, humidity 0–100, temperature −40–85, distance 2–400 cm per HC-SR04 datasheet; edit `min`/`max` if needed).
- Field averages (raw ADC) appear only when **both** sensors are valid. Moisture is **not** converted to % and nothing assumes high = wet.
- Irrigation text (if enabled) is labelled a *calculated suggestion*, not relay status. Relay status is not uploaded by the ESP32; `sensorConfig.relays` is ready (set `enabled:true` + `field`) for when it is. The dashboard does not control relays or the gate.
- DHT11 failures leave fields 1–2 empty in an entry; those cards show "No reading" while the rest keep working.

## Verify live data
1. Browser test: `https://api.thingspeak.com/channels/3551413/feeds.json?results=1&api_key=YOUR_KEY` → JSON with `field1`…`field8`.
2. Header pill: green **Live data**; amber **Old data** (ESP32 stopped); red **Connection error**.
3. "Last Updated" should match the newest point in ThingSpeak's chart.
4. Change something physical (hand over the ultrasonic sensor, blow on the flow sensor) and watch values change within ~20–40 s.

Language (हिन्दी/English), voice summaries (Chrome/Edge; localhost/HTTPS) and PWA files are kept; the service worker never caches ThingSpeak requests.

## Irriveo branding
Palette: Forest Green `#245C3A`, Water Blue `#2786A6`, Off-White `#F7F7F0` (CSS variables at the top of `style.css`). This rebrand changed only `index.html` text/markup, `style.css`, icons, manifest and this README — `script.js` and `config.js` are unchanged.
