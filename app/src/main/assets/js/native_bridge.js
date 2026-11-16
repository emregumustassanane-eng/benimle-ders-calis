// =========================================================================
// NATIVE BRIDGE: device notifications. Inside the Android app these call the
// Java bridge window.AndroidNotify (real notifications + alarms that fire even
// when the app is closed). In a normal browser they fall back to the web
// Notification API where possible, otherwise they quietly do nothing.
// =========================================================================
const NATIVE_TIMER_END_ID = 1001;

function nativeHasBridge() {
  return typeof window.AndroidNotify !== 'undefined' && window.AndroidNotify !== null;
}

function nativeNotificationsAvailable() {
  try {
    if (nativeHasBridge()) return !!window.AndroidNotify.hasPermission();
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  } catch (e) {
    return false;
  }
}

// Asks for permission. Android 13+ shows the system dialog; the result arrives
// via window.onNativeNotifyPermission(granted). `onResult` is optional.
function nativeRequestNotificationPermission(onResult) {
  try {
    if (nativeHasBridge()) {
      if (window.AndroidNotify.hasPermission()) { if (onResult) onResult(true); return; }
      if (onResult) {
        const prev = window.onNativeNotifyPermission;
        window.onNativeNotifyPermission = (granted) => {
          window.onNativeNotifyPermission = prev;
          onResult(!!granted);
        };
      }
      window.AndroidNotify.requestPermission();
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.requestPermission) {
      Notification.requestPermission().then(p => { if (onResult) onResult(p === 'granted'); });
    } else if (onResult) {
      onResult(false);
    }
  } catch (e) {
    if (onResult) onResult(false);
  }
}

function nativeNotifyNow(title, body) {
  try {
    if (nativeHasBridge()) { window.AndroidNotify.notifyNow(String(title), String(body || '')); return; }
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body: body || '' });
  } catch (e) {}
}

// Web fallback for scheduled timer-end (only fires while the page is open).
let nativeWebTimerEndHandle = null;

// Schedules the "time is up" notification for epochMs (Date.now()-based).
// phase: 'work' | 'break' — the phase that is ending.
function nativeScheduleTimerEnd(epochMs, phase) {
  const isWork = phase !== 'break';
  const title = isWork ? '⏰ Süre doldu!' : '📚 Mola bitti!';
  const body = isWork ? 'Harika iş çıkardın, mola zamanı ☕' : 'Mola bitti, masaya dönelim! Minik dostun seni bekliyor 🐾';
  try {
    if (nativeHasBridge()) { window.AndroidNotify.scheduleAt(NATIVE_TIMER_END_ID, Math.round(epochMs), title, body); return; }
    clearTimeout(nativeWebTimerEndHandle);
    const delay = Math.max(0, epochMs - Date.now());
    nativeWebTimerEndHandle = setTimeout(() => {
      if (document.hidden) nativeNotifyNow(title, body);
    }, delay);
  } catch (e) {}
}

function nativeCancelTimerEnd() {
  try {
    if (nativeHasBridge()) { window.AndroidNotify.cancel(NATIVE_TIMER_END_ID); return; }
    clearTimeout(nativeWebTimerEndHandle);
    nativeWebTimerEndHandle = null;
  } catch (e) {}
}

// timesArray: ["09:00", "20:30"]. Replaces the whole set; [] disables. Reminders
// are skipped automatically on days the user already studied (Android).
function nativeSetDailyReminders(timesArray) {
  try {
    const clean = (timesArray || []).filter(t => /^\d{1,2}:\d{2}$/.test(String(t))).map(String);
    if (nativeHasBridge()) window.AndroidNotify.setDailyReminders(JSON.stringify(clean));
  } catch (e) {}
}

function nativeNotifyAchievement(name) {
  nativeNotifyNow('🏆 Yeni başarım açıldı!', name + ' — tebrikler! Odanda kutlama zamanı 🎉');
}

// Generic one-shot notification (exam reminders etc.). ids must not clash with
// NATIVE_TIMER_END_ID (1001) or the daily reminder ids (2000-2011).
const nativeWebOneShots = {};
function nativeScheduleAt(id, epochMs, title, body) {
  try {
    if (nativeHasBridge()) { window.AndroidNotify.scheduleAt(id, Math.round(epochMs), String(title), String(body || '')); return; }
    clearTimeout(nativeWebOneShots[id]);
    const delay = epochMs - Date.now();
    if (delay > 0 && delay < 24 * 3600 * 1000) nativeWebOneShots[id] = setTimeout(() => nativeNotifyNow(title, body), delay);
  } catch (e) {}
}

function nativeCancelId(id) {
  try {
    if (nativeHasBridge()) { window.AndroidNotify.cancel(id); return; }
    clearTimeout(nativeWebOneShots[id]);
    delete nativeWebOneShots[id];
  } catch (e) {}
}
