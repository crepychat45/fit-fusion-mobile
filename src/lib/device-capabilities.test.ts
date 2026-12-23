import { afterEach, describe, expect, it, vi } from 'vitest';
import { deviceCapabilities } from './device-capabilities';
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('observed device capabilities', () => {
  it('does not report insecure Bluetooth or media as available', () => {
    vi.stubGlobal('isSecureContext', false);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: {} });
    expect(deviceCapabilities().bluetooth).toBe(false); expect(deviceCapabilities().media).toBe(false);
    delete (navigator as Navigator & { bluetooth?: unknown }).bluetooth;
  });
  it('updates observed connectivity without claiming a server connection', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(deviceCapabilities().online).toBe(false); expect(deviceCapabilities().installed).toBe(true);
  });
});
