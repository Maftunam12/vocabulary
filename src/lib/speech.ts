export const speechSupported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;

/** Browser text-to-speech (Web Speech API). Voice quality depends on the device. */
export function speak(text: string, rate = 1): boolean {
  if (!speechSupported()) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("en"));
  if (voice) u.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}
