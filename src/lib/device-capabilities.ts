export interface DeviceCapabilities { secure: boolean; online: boolean; bluetooth: boolean; speech: boolean; media: boolean; installed: boolean; }
export function deviceCapabilities(): DeviceCapabilities {
  return { secure: window.isSecureContext, online: navigator.onLine, bluetooth: 'bluetooth' in navigator && window.isSecureContext, speech: 'speechSynthesis' in window, media: !!navigator.mediaDevices?.getUserMedia && window.isSecureContext, installed: window.matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & { standalone?: boolean }).standalone };
}
