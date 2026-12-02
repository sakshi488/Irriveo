/* Copy this file to config.js and edit it. config.js is listed in .gitignore.
   SECURITY: anything in a frontend file is visible to whoever opens the page.
   A private channel's Read API Key placed here is NOT secret once the site is deployed.
   For a public deployment, use a small backend that holds the key (or make the channel public). */
window.APP_CONFIG = {
  channelId: "3551413",
  readApiKey: "",             // ThingSpeak READ API key (never the Write key). "" works for a public channel
  refreshSeconds: 20,         // minimum enforced: 15. ESP32 uploads about every 20 s
  staleAfterMinutes: 2,       // newest entry older than this is shown as "old", not live
  irrigationThreshold: 2500,  // raw ADC threshold used in the ESP32 code (draws a red mark on the bars)
  irrigationNeededWhen: null, // "above" or "below": set ONLY after checking the ESP32 logic. null = no suggestion shown
  canalReferenceCm: null      // sensor-to-canal-bottom distance in cm. null = show distance only (no water level)
};
