/**
 * Which store the player's device uses, for the "manage subscription" link.
 * Expo inlines process.env.EXPO_OS ('ios' | 'android' | 'web'); the web app
 * falls back to the browser's user agent. Returns 'ios', 'android' or null.
 */
function storePlatform() {
  const expo = typeof process !== 'undefined' && process.env ? process.env.EXPO_OS : undefined;
  if (expo === 'ios' || expo === 'android') return expo;
  if (typeof navigator === 'undefined' || !navigator.userAgent) return null;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return null;
}

module.exports = { storePlatform };
