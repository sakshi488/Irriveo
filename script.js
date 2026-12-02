/* Smart Canal Irrigation System — ThingSpeak dashboard.
   Layers: (1) CONFIG  (2) TEXT  (3) DATA (fetch/parse/average)  (4) RENDER  (5) VOICE  (6) START.
   No demo or fake data: if ThingSpeak cannot be reached, the page says so. */

// ---------- 1. CONFIG ----------
// User settings come from config.js (git-ignored). Defaults below are only fallbacks.
const CFG = Object.assign({ channelId:"3551413", readApiKey:"", refreshSeconds:20, staleAfterMinutes:2,
  irrigationThreshold:2500, irrigationNeededWhen:null, canalReferenceCm:null }, window.APP_CONFIG || {});
const refCm = () => Number.isFinite(CFG.canalReferenceCm) && CFG.canalReferenceCm > 0 ? CFG.canalReferenceCm : null;

// ThingSpeak field mapping (source of truth) — matches the ESP32 upload:
// field1 humidity, field2 temperature, field3-6 raw ADC moisture (rain1-4), field7 ultrasonic distance (cm), field8 flow (L/min)
const sensorConfig = {
  environment: {
    airHumidity: { field:"field1", labelKey:"airHumidity", unit:"%",  min:0,   max:100, icon:"humidity" },
    temperature: { field:"field2", labelKey:"temperature", unit:"°C", min:-40, max:85,  icon:"thermo" }
  },
  field1: {
    moisture1A: { field:"field3", labelKey:"moisture1A", kind:"moisture", min:0, max:4095 },
    moisture1B: { field:"field4", labelKey:"moisture1B", kind:"moisture", min:0, max:4095 }
  },
  field2: {
    moisture2A: { field:"field5", labelKey:"moisture2A", kind:"moisture", min:0, max:4095 },
    moisture2B: { field:"field6", labelKey:"moisture2B", kind:"moisture", min:0, max:4095 }
  },
  canal: {   // HC-SR04 datasheet range 2–400 cm: anything outside is shown as invalid (e.g. a timeout reading of 0)
    canalDistance: { field:"field7", labelKey:"canalDistance", unit:"cm",    min:2, max:400, icon:"level", kind:"distance" },
    flowRate:      { field:"field8", labelKey:"canalFlow",     unit:"L/min", min:0, icon:"flow" }
  },
  relays: {  // FUTURE: the ESP32 does not upload relay status yet. Set enabled:true and field:"fieldN" once it does.
    relay1: { enabled:false, field:null, labelKey:"relay1", min:0, max:1 },
    relay2: { enabled:false, field:null, labelKey:"relay2", min:0, max:1 }
  }
};

// ---------- 2. TEXT ----------
const TEXT = {
  hi: {
    appTitle:"स्मार्ट नहर सिंचाई प्रणाली", subtitle:"नहर के पानी और खेत की नमी को रियल-टाइम में देखें।",
    help:"मदद", helpText:"यह पेज ThingSpeak के फ़ील्ड 1–8 से ESP32 की ताज़ा रीडिंग दिखाता है। नमी सेंसर कच्चे ADC मान देते हैं (कैलिब्रेट नहीं)। हर खेत का औसत दो सेंसर से अपने-आप निकलता है।",
    conn_loading:"जुड़ रहा है…", conn_live:"लाइव डेटा", conn_stale:"पुराना डेटा", conn_error:"कनेक्शन त्रुटि", conn_nodata:"अभी डेटा नहीं",
    updated:"अंतिम अपडेट", agoNow:"अभी", agoMin:"{n} मिनट पहले", agoHr:"{n} घंटे पहले", agoDay:"{n} दिन पहले",
    refresh:"🔄 रीडिंग अपडेट करें", refreshing:"अपडेट हो रहा है…", src:"डेटा स्रोत: ThingSpeak चैनल {id}",
    bn_loading:"ThingSpeak से डेटा लोड हो रहा है…", bn_stale:"यह डेटा पुराना है (अंतिम अपडेट: {t})। इसे लाइव रीडिंग न समझें।",
    bn_error:"ThingSpeak से डेटा नहीं मिल पाया: {e}। जो रीडिंग दिख रही हैं वे लाइव नहीं हैं।", bn_errorNone:"ThingSpeak से डेटा नहीं मिल पाया: {e}।",
    bn_nodata:"चैनल में अभी कोई रीडिंग नहीं है। जाँचें कि ESP32 डेटा भेज रहा है।",
    err_auth:"चैनल निजी हो सकता है या Read API Key गलत/खाली है (config.js देखें)", err_notfound:"चैनल नहीं मिला (Channel ID जाँचें)",
    err_http:"सर्वर की समस्या", err_network:"इंटरनेट या नेटवर्क की समस्या", err_timeout:"जवाब आने में बहुत समय लगा",
    secFields:"मिट्टी की नमी — खेत", secEnv:"पर्यावरण की स्थिति", secCanal:"मुख्य नहर की निगरानी", secLayout:"सिस्टम का नक्शा",
    field1Title:"कृषि खेत 1", field2Title:"कृषि खेत 2", field1Avg:"खेत 1 की औसत नमी", field2Avg:"खेत 2 की औसत नमी",
    moisture1A:"नमी सेंसर 1A", moisture1B:"नमी सेंसर 1B", moisture2A:"नमी सेंसर 2A", moisture2B:"नमी सेंसर 2B",
    airHumidity:"वायु आर्द्रता", temperature:"तापमान", canalFlow:"नहर का जल प्रवाह",
    missing:"रीडिंग उपलब्ध नहीं", invalid:"अमान्य रीडिंग", avgNA:"औसत उपलब्ध नहीं — किसी सेंसर की मान्य रीडिंग नहीं मिली",
    rawUnit:"raw ADC", rawNote:"नमी सेंसर कच्चे ADC मान (0–4095) देते हैं, कैलिब्रेट नहीं। ऊँचा मान गीला है या सूखा — यह सेंसर पर निर्भर है।",
    schCanal:"मुख्य नहर", schLevel:"अल्ट्रासोनिक", schFlow:"प्रवाह सेंसर", schField1:"खेत 1", schField2:"खेत 2", schEnv:"वायु आर्द्रता · तापमान",
    layoutDesc:"एक मुख्य नहर दोनों खेतों को पानी देती है। हर खेत में दो नमी सेंसर हैं।",
    layoutNote:"दोनों खेतों को एक ही मुख्य नहर से पानी मिलता है। नहर में अल्ट्रासोनिक और प्रवाह सेंसर लगे हैं।",
    voiceTitle:"आवाज़ से पूछें", askVoice:"बोलकर पूछें", listen:"स्थिति सुनें", stop:"रुकें",
    qField1:"खेत 1 में नमी कितनी है?", qField2:"खेत 2 में नमी कितनी है?", qEnv:"तापमान और आर्द्रता कितनी है?",
    listening:"सुन रहा हूँ… बोलिए", noRecog:"इस ब्राउज़र में बोलकर पूछना उपलब्ध नहीं है। नीचे दिए सवाल दबाएँ (Chrome या Edge आज़माएँ)।",
    noSpeech:"इस ब्राउज़र में आवाज़ सुनाना उपलब्ध नहीं है। जवाब स्क्रीन पर पढ़ें।",
    micDenied:"माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र सेटिंग में अनुमति दें।", noHeard:"आवाज़ समझ नहीं आई। फिर कोशिश करें।",
    notUnderstood:"सवाल समझ नहीं आया। पूछिए: खेत 1 में नमी कितनी है, खेत 2 में नमी कितनी है, या तापमान कितना है?", sp_field:"{f} की औसत नमी रीडिंग {v} (raw ADC) है।", sp_fieldNA:"{f} की औसत नमी उपलब्ध नहीं है।",
    sp_temp:"तापमान {v} डिग्री सेल्सियस है।", sp_hum:"वायु आर्द्रता {v} प्रतिशत है।", sp_naSensor:"{s} की रीडिंग उपलब्ध नहीं है।", sp_nodata:"अभी कोई सेंसर डेटा उपलब्ध नहीं है।",
    sp_stale:"चेतावनी: यह डेटा पुराना है, लाइव नहीं है।", f1:"खेत 1", f2:"खेत 2",
    canalDistance:"पानी की सतह की दूरी", distNote:"सेंसर से पानी की सतह तक की दूरी। संदर्भ दूरी सेट होने तक इसे जल स्तर न समझें।", levelCalc:"गणना किया जल स्तर", levelRefNote:"संदर्भ दूरी {r} cm के आधार पर", refInvalid:"दूरी संदर्भ दूरी से ज़्यादा है — config.js जाँचें", updShort:"अपडेट", thrNote:"लाल निशान = ESP32 की सिंचाई सीमा ({v})।", guide_yes:"गणना: सिंचाई की ज़रूरत हो सकती है", guide_no:"गणना: अभी सिंचाई की ज़रूरत नहीं", guideNote:"यह गणना की गई सलाह है, रिले की असली स्थिति नहीं।", relay1:"रिले 1 की स्थिति", relay2:"रिले 2 की स्थिति", relayOn:"चालू", relayOff:"बंद", sp_dist:"पानी की सतह की दूरी {v} सेंटीमीटर है।", sp_level:"गणना किया गया जल स्तर {v} सेंटीमीटर है।", sp_flow:"जल प्रवाह {v} लीटर प्रति मिनट है।", qCanal:"नहर में पानी कितना है?",
    footNote:"डेटा ThingSpeak (फ़ील्ड 1–8) से आता है। रिले की स्थिति अभी ThingSpeak में नहीं भेजी जाती।"
  },
  en: {
    appTitle:"Smart Canal Irrigation System", subtitle:"Monitor canal water and field moisture in real time.",
    help:"Help", helpText:"This page shows the latest ESP32 readings from ThingSpeak fields 1–8. Moisture sensors give raw ADC values (not calibrated). Each field's average is calculated from its two sensors.",
    conn_loading:"Connecting…", conn_live:"Live data", conn_stale:"Old data", conn_error:"Connection error", conn_nodata:"No data yet",
    updated:"Last Updated", agoNow:"just now", agoMin:"{n} min ago", agoHr:"{n} h ago", agoDay:"{n} d ago",
    refresh:"🔄 Refresh Readings", refreshing:"Refreshing…", src:"Data source: ThingSpeak channel {id}",
    bn_loading:"Loading data from ThingSpeak…", bn_stale:"This data is old (last update: {t}). Do not treat it as a live reading.",
    bn_error:"Could not get data from ThingSpeak: {e}. Any readings shown are not live.", bn_errorNone:"Could not get data from ThingSpeak: {e}.",
    bn_nodata:"The channel has no readings yet. Check that the ESP32 is uploading data.",
    err_auth:"the channel may be private, or the Read API Key is wrong/empty (see config.js)", err_notfound:"channel not found (check the Channel ID)",
    err_http:"server problem", err_network:"internet or network problem", err_timeout:"the request timed out",
    secFields:"Soil moisture — fields", secEnv:"Environmental Conditions", secCanal:"Main Canal Monitoring", secLayout:"System layout",
    field1Title:"Agricultural Field 1", field2Title:"Agricultural Field 2", field1Avg:"Field 1 Average Moisture", field2Avg:"Field 2 Average Moisture",
    moisture1A:"Moisture Sensor 1A", moisture1B:"Moisture Sensor 1B", moisture2A:"Moisture Sensor 2A", moisture2B:"Moisture Sensor 2B",
    airHumidity:"Air Humidity", temperature:"Temperature", canalFlow:"Canal Water Flow",
    missing:"No reading", invalid:"Invalid reading", avgNA:"Average unavailable — a sensor has no valid reading",
    rawUnit:"raw ADC", rawNote:"Moisture sensors send raw ADC values (0–4095), not calibrated. Whether a higher value means wetter or drier soil depends on the sensor.",
    schCanal:"Main Canal", schLevel:"Ultrasonic", schFlow:"Flow sensor", schField1:"Field 1", schField2:"Field 2", schEnv:"Air humidity · Temperature",
    layoutDesc:"One main canal supplies both fields. Each field has two moisture sensors.",
    layoutNote:"Both fields are supplied by the same main canal. The canal has an ultrasonic sensor and a flow sensor.",
    voiceTitle:"Ask by voice", askVoice:"Ask by voice", listen:"Speak Status", stop:"Stop",
    qField1:"How is Field 1 moisture?", qField2:"How is Field 2 moisture?", qEnv:"What are temperature and humidity?",
    listening:"Listening… please speak", noRecog:"Voice questions are not supported in this browser. Tap a question below (try Chrome or Edge).",
    noSpeech:"Spoken answers are not supported in this browser. Please read the answer on screen.",
    micDenied:"Microphone permission was denied. Allow it in browser settings.", noHeard:"Could not hear you. Please try again.",
    notUnderstood:"I did not understand. Try: how is Field 1 moisture, how is Field 2 moisture, or what is the temperature?", sp_field:"{f} average moisture reading is {v} (raw ADC).", sp_fieldNA:"{f} average moisture is not available.",
    sp_temp:"Temperature is {v} degrees Celsius.", sp_hum:"Air humidity is {v} percent.", sp_naSensor:"{s} reading is not available.", sp_nodata:"No sensor data is available yet.",
    sp_stale:"Warning: this data is old and not live.", f1:"Field 1", f2:"Field 2",
    canalDistance:"Water Surface Distance", distNote:"Distance from the sensor to the water surface. Do not read it as water level unless a reference distance is set.", levelCalc:"Calculated water level", levelRefNote:"Based on reference distance {r} cm", refInvalid:"Distance exceeds the reference distance — check config.js", updShort:"Updated", thrNote:"Red mark = ESP32 irrigation threshold ({v}).", guide_yes:"Calculated: irrigation may be needed", guide_no:"Calculated: irrigation not needed now", guideNote:"This is a calculated suggestion, not the confirmed relay status.", relay1:"Relay 1 status", relay2:"Relay 2 status", relayOn:"ON", relayOff:"OFF", sp_dist:"Water surface distance is {v} centimetres.", sp_level:"Calculated water level is {v} centimetres.", sp_flow:"Water flow is {v} litres per minute.", qCanal:"How much water is in the canal?",
    footNote:"Data comes from ThingSpeak (fields 1–8). Relay status is not uploaded to ThingSpeak yet."
  }
};

// ---------- 3. DATA ----------
const state = { lang:"hi", loading:true, busy:false, data:null, nodata:false, error:null };
const $ = id => document.getElementById(id);
const t = (k, v = {}) => (TEXT[state.lang][k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
const locale = () => state.lang === "hi" ? "hi-IN" : "en-IN";
const fmt = n => Number(n).toLocaleString(locale(), { maximumFractionDigits: 1 });

// Flat list of sensors that have a ThingSpeak field (disabled/unassigned canal sensors are skipped).
function allSensors() {
  const out = [];
  for (const [group, sensors] of Object.entries(sensorConfig))
    for (const [key, def] of Object.entries(sensors))
      if (def.enabled !== false && def.field) out.push({ group, key, def });
  return out;
}
const rangeFor = def => [def.min ?? null, def.max ?? null];

function parseValue(raw, def) {            // never turns a missing value into 0
  if (raw === null || raw === undefined || String(raw).trim() === "") return { state:"missing" };
  const v = Number(raw);
  if (!Number.isFinite(v)) return { state:"invalid" };
  const [lo, hi] = rangeFor(def);
  if ((lo !== null && v < lo) || (hi !== null && v > hi)) return { state:"invalid" };
  return { state:"ok", value:v };
}

const reading = key => state.data && state.data.readings[key];
function groupAverage(group) {             // needs ALL sensors of the field to be valid
  const rs = Object.keys(sensorConfig[group]).map(reading);
  if (rs.some(r => !r || r.state !== "ok")) return null;
  return rs.reduce((s, r) => s + r.value, 0) / rs.length;
}

function buildUrl() {
  const key = CFG.readApiKey ? `&api_key=${encodeURIComponent(CFG.readApiKey)}` : "";
  return `https://api.thingspeak.com/channels/${encodeURIComponent(CFG.channelId)}/feeds.json?results=1${key}`;
}

let inFlight = false;
async function loadData() {
  if (inFlight) return;                    // never stack requests
  inFlight = true; state.busy = true; render();
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 10000);
  try {
    const res = await fetch(buildUrl(), { signal: ctl.signal, cache: "no-store" });
    if (!res.ok) throw { kind: [400, 401].includes(res.status) ? "err_auth" : res.status === 404 ? "err_notfound" : "err_http" };
    const feed = ((await res.json()).feeds || [])[0];
    state.error = null;
    if (!feed) { state.nodata = true; }
    else {
      const readings = {};
      allSensors().forEach(({ key, def }) => readings[key] = parseValue(feed[def.field], def));
      state.data = { readings, createdAt: new Date(feed.created_at) };
      state.nodata = false;
    }
  } catch (e) {
    state.error = e && e.kind ? e.kind : e && e.name === "AbortError" ? "err_timeout" : "err_network";
  } finally {
    clearTimeout(timer); inFlight = false; state.busy = false; state.loading = false; render();
  }
}

function connStatus() {
  if (state.loading) return "loading";
  if (state.error) return "error";
  if (state.nodata || !state.data) return "nodata";
  const age = Date.now() - state.data.createdAt.getTime();
  return age <= CFG.staleAfterMinutes * 60000 ? "live" : "stale";   // invalid date -> NaN -> stale
}

// ---------- 4. RENDER ----------
const svg = p => `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = {
  plant: svg('<path d="M24 40V22M24 26c0-8-6-12-14-12 0 8 6 12 14 12zM24 22c0-7 5-11 13-11 0 7-5 11-13 11zM8 42h32"/>'),
  humidity: svg('<path d="M24 6S10 22 10 31a14 14 0 0 0 28 0C38 22 24 6 24 6z"/>'),
  thermo: svg('<path d="M20 28V10a4 4 0 0 1 8 0v18a8 8 0 1 1-8 0z"/><path d="M24 20v14"/>'),
  level: svg('<path d="M8 8v32M8 14h7M8 22h7M8 30h7M22 30c4-4 6 4 10 0s6 4 10 0M22 38c4-4 6 4 10 0s6 4 10 0"/>'),
  flow: svg('<path d="M4 16c5-5 8 5 14 0s8 5 14 0 8 5 12 0M4 26c5-5 8 5 14 0s8 5 14 0 8 5 12 0M4 36c5-5 8 5 14 0s8 5 14 0 8 5 12 0"/>')
};
// Bar for raw ADC (neutral colour, no wet/dry meaning) with an optional threshold tick; plain % bar when max = 100.
const bar = (v, max, thr = null) => {
  const pct = x => Math.max(0, Math.min(100, x / max * 100));
  return `<div class="bar${max === 100 ? "" : " raw"}" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v}"><div style="width:${pct(v)}%"></div>${thr !== null ? `<i class="thr" style="left:${pct(thr)}%"></i>` : ""}</div>`;
};
const threshold = () => Number.isFinite(CFG.irrigationThreshold) ? CFG.irrigationThreshold : null;
const timeText = d => d.toLocaleString(locale(), { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", second:"2-digit" });

function moistureRow(key, def) {
  const r = reading(key), name = t(def.labelKey);
  if (!r) return `<div class="srow"><span class="sname">${name}</span><span class="sval na">—</span></div>`;
  if (r.state !== "ok") return `<div class="srow"><span class="sname">${name}</span><span class="sval na">${t(r.state)}</span></div>`;
  return `<div class="srow"><span class="sname">${name}</span><span class="sval">${fmt(r.value)}<small>${t("rawUnit")}</small></span>${bar(r.value, 4095, threshold())}</div>`;
}

// Calculated suggestion only (never shown as relay status). Needs irrigationNeededWhen = "above" | "below" in config.js.
function guidance(avg) {
  const thr = threshold(), rule = CFG.irrigationNeededWhen;
  if (thr === null || !["above", "below"].includes(rule)) return "";
  const need = rule === "above" ? avg > thr : avg < thr;
  return `<p class="guide" data-need="${need}">${t(need ? "guide_yes" : "guide_no")}</p><p class="explain">${t("guideNote")}</p>`;
}

function relayRow(group) {                 // appears only after relay fields are enabled in sensorConfig.relays
  const key = group === "field1" ? "relay1" : "relay2", def = sensorConfig.relays[key];
  if (!(def.enabled && def.field)) return "";
  const r = reading(key);
  const txt = !r ? "—" : r.state !== "ok" ? t(r.state) : t(r.value === 1 ? "relayOn" : "relayOff");
  return `<div class="srow"><span class="sname">${t(def.labelKey)}</span><span class="sval">${txt}</span></div>`;
}

function fieldCard(group) {
  const rows = Object.entries(sensorConfig[group]).map(([k, d]) => moistureRow(k, d)).join("");
  const avg = groupAverage(group);
  const avgHtml = avg === null
    ? `<p class="na">${state.data ? t("avgNA") : "—"}</p>`
    : `<p class="avgval">${fmt(avg)}<small>${t("rawUnit")}</small></p>${bar(avg, 4095, threshold())}${guidance(avg)}`;
  return `<section class="card field" aria-label="${t(group + "Title")}">${ICON.plant}<h3>${t(group + "Title")}</h3>${rows}${relayRow(group)}
    <div class="avg"><h4>${t(group + "Avg")}</h4>${avgHtml}</div></section>`;
}

// Water level is calculated ONLY when a valid reference distance (sensor -> canal bottom) is set in config.js.
function levelInfo(d) {
  const ref = refCm();
  if (ref === null) return `<p class="explain">${t("distNote")}</p>`;
  if (d > ref) return `<p class="na">${t("refInvalid")}</p>`;
  return `<p class="sub">${t("levelCalc")}: <strong>${fmt(ref - d)} cm</strong></p><p class="explain">${t("levelRefNote", { r: fmt(ref) })}</p>`;
}

function valueCard(key, def, stamp = false) {   // environment cards and canal cards
  const r = reading(key);
  let body;
  if (!r) body = `<p class="na">—</p>`;
  else if (r.state !== "ok") body = `<p class="na">${t(r.state)}</p>`;
  else {
    body = `<p class="big">${fmt(r.value)}<small>${def.unit}</small></p>${def.unit === "%" ? bar(r.value, 100) : ""}`;
    if (def.kind === "distance") body += levelInfo(r.value);
  }
  const d = state.data && state.data.createdAt;
  const upd = stamp && d && !isNaN(d) ? `<p class="upd">${t("updShort")}: ${timeText(d)}</p>` : "";
  return `<article class="card">${ICON[def.icon]}<h3>${t(def.labelKey)}</h3>${body}${upd}</article>`;
}

function agoText(date) {
  const m = Math.floor((Date.now() - date.getTime()) / 60000);
  return m < 1 ? t("agoNow") : m < 60 ? t("agoMin", { n:m }) : m < 1440 ? t("agoHr", { n:Math.floor(m / 60) }) : t("agoDay", { n:Math.floor(m / 1440) });
}
function renderStatus() {
  const s = connStatus(), d = state.data;
  $("conn").dataset.s = s; $("connText").textContent = t("conn_" + s);
  const ok = d && !isNaN(d.createdAt);
  $("updatedAt").textContent = ok ? timeText(d.createdAt) : "—";
  if (ok) $("updatedAt").dateTime = d.createdAt.toISOString();
  $("ageText").textContent = ok ? `(${agoText(d.createdAt)})` : "";
  $("srcText").textContent = t("src", { id: CFG.channelId });
  $("refreshBtn").textContent = state.busy ? t("refreshing") : t("refresh");
  $("refreshBtn").disabled = state.busy;
  $("main").classList.toggle("old", !!d && s !== "live");
  const b = $("banner"); let msg = "";
  if (s === "loading") msg = t("bn_loading");
  else if (s === "error") msg = t(d ? "bn_error" : "bn_errorNone", { e: t(state.error) });
  else if (s === "stale") msg = t("bn_stale", { t: ok ? timeText(d.createdAt) : "—" });
  else if (s === "nodata") msg = t("bn_nodata");
  b.hidden = !msg; b.textContent = msg; b.dataset.s = s;
}

function render() {
  renderStatus();
  $("fieldsGrid").innerHTML = fieldCard("field1") + fieldCard("field2");
  $("envGrid").innerHTML = Object.entries(sensorConfig.environment).map(([k, d]) => valueCard(k, d)).join("");
  $("canalGrid").innerHTML = Object.entries(sensorConfig.canal).map(([k, d]) => valueCard(k, d, true)).join("");
  $("thrNote").textContent = threshold() === null ? "" : t("thrNote", { v: threshold() });
}

function updateLanguage(lang) {
  state.lang = lang;
  try { sessionStorage.setItem("sia-lang", lang); } catch (e) {}
  stopSpeaking();
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
  document.querySelectorAll("[data-i18n-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  $("answer").textContent = "";
  render();
}

function toast(msg) {
  const el = $("toast"); el.textContent = msg; el.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => el.hidden = true, 4500);
}

// ---------- 5. VOICE (only speaks readings that actually exist) ----------
function sentences(kind) {
  if (!state.data) return [t("sp_nodata")];
  const ok = key => { const r = reading(key); return r && r.state === "ok" ? r.value : null; };
  if (kind === "field1" || kind === "field2") {
    const avg = groupAverage(kind), f = t(kind === "field1" ? "f1" : "f2");
    return [avg === null ? t("sp_fieldNA", { f }) : t("sp_field", { f, v: fmt(avg) })];
  }
  if (kind === "env") {
    const T = ok("temperature"), H = ok("airHumidity");
    return [T !== null ? t("sp_temp", { v: fmt(T) }) : t("sp_naSensor", { s: t("temperature") }),
            H !== null ? t("sp_hum", { v: fmt(H) }) : t("sp_naSensor", { s: t("airHumidity") })];
  }
  const D = ok("canalDistance"), F = ok("flowRate"), ref = refCm(), out = [];
  out.push(D !== null ? t("sp_dist", { v: fmt(D) }) : t("sp_naSensor", { s: t("canalDistance") }));
  if (D !== null && ref !== null && D <= ref) out.push(t("sp_level", { v: fmt(ref - D) }));
  out.push(F !== null ? t("sp_flow", { v: fmt(F) }) : t("sp_naSensor", { s: t("canalFlow") }));
  return out;
}
function currentStatusText() {
  if (!state.data) return t("sp_nodata");   // say it once, not once per section
  const pre = connStatus() !== "live" ? [t("sp_stale")] : [];
  return pre.concat(sentences("field1"), sentences("field2"), sentences("env"), sentences("canal")).join(" ");
}

let currentUtterance = null;
function setSpeaking(on) {
  $("speakLabel").dataset.i18n = on ? "stop" : "listen";
  $("speakLabel").textContent = t(on ? "stop" : "listen");
  $("speakIcon").textContent = on ? "⏹" : "🔊";
  $("speakBtn").setAttribute("aria-pressed", on);
}
function stopSpeaking() {
  currentUtterance = null;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  setSpeaking(false);
}
function speak(text) {
  if (!("speechSynthesis" in window)) return toast(t("noSpeech"));
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = state.lang === "hi" ? "hi-IN" : "en-IN";
  const v = speechSynthesis.getVoices().find(x => x.lang.replace("_", "-").startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v;
  currentUtterance = u;
  const done = () => { if (u === currentUtterance) { currentUtterance = null; setSpeaking(false); } };
  u.onend = done; u.onerror = done;
  setSpeaking(true);
  speechSynthesis.speak(u);
}
function speakCurrentStatus() {
  if (currentUtterance) return stopSpeaking();
  const text = currentStatusText();
  $("answer").textContent = text;
  speak(text);
}
function answer(kind) { const text = sentences(kind).join(" "); $("answer").textContent = text; speak(text); }

function understand(q) {
  q = q.toLowerCase();
  if (/तापमान|temperature|आर्द्रता|humidity|गर्मी/.test(q)) return "env";
  if (/(खेत|field|फील्ड)\s*(1|१|एक|one)|पहला|पहले|first/.test(q)) return "field1";
  if (/(खेत|field|फील्ड)\s*(2|२|दो|two)|दूसरा|दूसरे|second/.test(q)) return "field2";
  if (/नहर|canal|water|पानी|बहाव|flow/.test(q)) return "canal";
  return null;
}

let recognition = null;
function toggleMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast(t("noRecog"));
  if (recognition) { recognition.stop(); return; }
  recognition = new SR();
  recognition.lang = state.lang === "hi" ? "hi-IN" : "en-IN";
  recognition.onstart = () => { $("micBtn").classList.add("on"); $("answer").textContent = t("listening"); };
  recognition.onresult = e => {
    const heard = e.results[0][0].transcript, kind = understand(heard);
    if (kind) { answer(kind); $("answer").textContent = `“${heard}” → ` + sentences(kind).join(" "); }
    else $("answer").textContent = t("notUnderstood");
  };
  recognition.onerror = e => { $("answer").textContent = ""; toast(["not-allowed", "service-not-allowed"].includes(e.error) ? t("micDenied") : t("noHeard")); };
  recognition.onend = () => { $("micBtn").classList.remove("on"); recognition = null; };
  try { recognition.start(); } catch (err) { recognition = null; toast(t("noRecog")); }
}

// ---------- 6. START ----------
function init() {
  document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => updateLanguage(b.dataset.lang)));
  document.querySelectorAll("[data-q]").forEach(b => b.addEventListener("click", () => answer(b.dataset.q)));
  $("refreshBtn").addEventListener("click", loadData);
  $("speakBtn").addEventListener("click", speakCurrentStatus);
  $("micBtn").addEventListener("click", toggleMic);
  $("helpBtn").addEventListener("click", () => { const open = $("help").hidden; $("help").hidden = !open; $("helpBtn").setAttribute("aria-expanded", open); });
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  let saved = null; try { saved = sessionStorage.getItem("sia-lang"); } catch (e) {}
  updateLanguage(saved === "en" ? "en" : "hi");

  const every = Math.max(15, Number(CFG.refreshSeconds) || 20) * 1000;   // be gentle with ThingSpeak
  loadData();
  setInterval(() => { if (!document.hidden) loadData(); }, every);
  setInterval(renderStatus, 15000);                                       // keeps "x min ago" and Live/Old honest
  document.addEventListener("visibilitychange", () => { if (!document.hidden) renderStatus(); });

  // PWA: needs https:// or localhost. The dashboard works if this fails.
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("service-worker.js").catch(() => {});
}
document.addEventListener("DOMContentLoaded", init);
