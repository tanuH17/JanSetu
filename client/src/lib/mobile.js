import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';

const SHOWN_NOTIFICATION_IDS = new Set();
const CHANNEL_ID = 'jansetu_alerts';

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function triggerAppRefresh(source = 'manual') {
  window.dispatchEvent(new CustomEvent('jansetu:refresh', { detail: { source, ts: Date.now() } }));
}

function hashIdToInt(str) {
  let hash = 0;
  const input = String(str || Date.now());
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1;
}

export async function ensureNotificationChannelAndPermission() {
  if (!isNativeAndroid()) return false;

  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'JanSetu Alerts & Updates',
      description: 'Complaint status updates, official announcements, and service alerts',
      importance: 4,
      visibility: 1,
      vibration: true,
    });

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display === 'granted') return true;
    if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
      const req = await LocalNotifications.requestPermissions();
      return req.display === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

export async function showLocalNotification({ id, title, body, link }) {
  if (!isNativeAndroid()) return;
  const key = String(id || `${title}-${body}`);
  if (SHOWN_NOTIFICATION_IDS.has(key)) return;
  SHOWN_NOTIFICATION_IDS.add(key);

  try {
    const granted = await ensureNotificationChannelAndPermission();
    if (!granted) return;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashIdToInt(key),
          title: title || 'JanSetu Update',
          body: body || 'You have a new update.',
          channelId: CHANNEL_ID,
          extra: { link: link || '' },
          iconColor: '#2563eb',
        },
      ],
    });
  } catch {
    // Safe fallback if notification scheduling fails
  }
}

export function initMobileBridge(navigate) {
  const cleanups = [];

  if (isNativeAndroid()) {
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#ffffff' }).catch(() => {});
    StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    ensureNotificationChannelAndPermission().catch(() => {});

    const backSubPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack || window.history.length > 1) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
    cleanups.push(() => backSubPromise.then((h) => h.remove()).catch(() => {}));

    const stateSubPromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        triggerAppRefresh('foreground');
      }
    });
    cleanups.push(() => stateSubPromise.then((h) => h.remove()).catch(() => {}));

    const tapSubPromise = LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const link = event?.notification?.extra?.link;
      if (!link) return;
      if (link.startsWith('#')) {
        const el = document.querySelector(link);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      } else if (typeof navigate === 'function') {
        navigate(link);
      }
    });
    cleanups.push(() => tapSubPromise.then((h) => h.remove()).catch(() => {}));
  }

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      triggerAppRefresh('visibility');
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);
  cleanups.push(() => document.removeEventListener('visibilitychange', handleVisibility));

  const handleFocusIn = (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      setTimeout(() => {
        e.target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }, 250);
    }
  };
  document.addEventListener('focusin', handleFocusIn);
  cleanups.push(() => document.removeEventListener('focusin', handleFocusIn));

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
