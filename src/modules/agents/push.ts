// What this browser can do about notifications. On iPhone, web notifications
// only work in the app opened from the Home Screen (iOS 16.4+), not in Safari.

export type PushSupport = 'ready' | 'install' | 'unsupported' | 'blocked'

export function pushSupport(): PushSupport {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios && !standalone) return 'install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return 'ready'
}

/** The app's service worker, once it's running: just after installing it can take a few seconds. There is none in `npm run dev`. */
export async function workerRegistration(): Promise<ServiceWorkerRegistration> {
  const reg = 'serviceWorker' in navigator
    ? await Promise.race([navigator.serviceWorker.ready, new Promise<undefined>((r) => setTimeout(() => r(undefined), 10_000))])
    : undefined
  if (!reg) throw new Error('Life isn’t ready for notifications yet. Close it, open it again and try once more.')
  return reg
}

/** This browser's push address, if it has one. */
export async function thisDeviceEndpoint(): Promise<string | null> {
  if (pushSupport() !== 'ready') return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription())?.endpoint ?? null
}
