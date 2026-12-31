import { Capacitor, registerPlugin } from '@capacitor/core';

const WindowColor = registerPlugin('WindowColor');

export const isNativeApp = Capacitor.isNativePlatform();

/** True in the store apps: the Android build, or the installed (standalone) Windows app. */
export const isAppMode = (() => {
  if (isNativeApp) return true;
  try {
    if (new URLSearchParams(window.location.search).has('app')) sessionStorage.setItem('p2p_app', '1');
    if (sessionStorage.getItem('p2p_app') === '1') return true;
  } catch {}
  return window.matchMedia('(display-mode: standalone)').matches;
})();

/** Native-shell polish: splash and Android back button. No-op on the web. */
export async function initNative() {
  if (!isNativeApp) return;
  document.documentElement.classList.add('p2p-native');

  const [{ SplashScreen }, { App }] = await Promise.all([
    import('@capacitor/splash-screen'),
    import('@capacitor/app'),
  ]);

  App.addListener('backButton', ({ canGoBack }) => {
    const dialog = [...document.querySelectorAll('dialog[open]')].pop();
    if (dialog) dialog.close();
    else if (canGoBack && window.location.pathname !== '/') window.history.back();
    else App.exitApp();
  });

  requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {}));
}

export function registerServiceWorker() {
  if (isNativeApp || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

export async function setStatusBar(dark) {
  const color = dark ? '#15171d' : '#faf7f0';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  if (!isNativeApp) return;
  const { StatusBar, Style } = await import('@capacitor/status-bar');
  await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  WindowColor.set({ color }).catch(() => {});
}

/** One approximate position (about 100 m), only when the person asks for it. */
export async function getApproximateLocation() {
  const options = { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 };
  let coords;
  if (isNativeApp) {
    const { Geolocation } = await import('@capacitor/geolocation');
    const status = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
    if (status.coarseLocation !== 'granted') throw new Error('denied');
    ({ coords } = await Geolocation.getCurrentPosition(options));
  } else {
    if (!navigator.geolocation) throw new Error('unavailable');
    ({ coords } = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options)));
  }
  return { lat: Number(coords.latitude.toFixed(3)), lng: Number(coords.longitude.toFixed(3)) };
}

/** Returns 'shared', 'copied' or 'failed'. */
export async function shareText({ title, text }) {
  try {
    if (isNativeApp) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title, text });
      return 'shared';
    }
  } catch (err) {
    if (/abort|cancel/i.test(`${err?.name} ${err?.message}`)) return 'shared';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
