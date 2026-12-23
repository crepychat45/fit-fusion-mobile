/** Optional startup work only. Security and AI are handled by real account services. */
import { registerAppWorker } from '@/lib/pwa';
import { APP_VERSION } from '@/lib/app-version';
import { logger } from '@/lib/logger';
import { performanceEnhancer } from './performance-enhancer';
import { mobileOptimizationEnhancer } from './mobile-optimization-enhancer';
export class AppInitializer {
  private static initialized = false;
  private static pending: Promise<void> | null = null;
  static initialize(): Promise<void> {
    if (this.pending) return this.pending;
    this.pending = this.start();
    return this.pending;
  }
  private static async start() {
    try {
      if ('IntersectionObserver' in window) document.querySelectorAll('img[data-src]').forEach(img => performanceEnhancer.setupLazyLoading(img, () => {
        const src = img.getAttribute('data-src'); if (src) { img.setAttribute('src', src); img.removeAttribute('data-src'); }
      }));
      mobileOptimizationEnhancer.initialize({ enableTouchOptimization: true, enableSafeAreaInsets: true, enableHapticFeedback: true, autoAdjustFontSize: true, enableKeyboardAvoidance: true });
      await registerAppWorker();
      this.initialized = true;
    } catch { logger.warn('Optional startup work could not finish; the app remains available.'); }
  }
  static getStatus() { return { initialized: this.initialized, timestamp: new Date(), version: APP_VERSION, features: ['Mobile layout helpers', 'Guarded offline worker registration'] }; }
  static runDiagnostics() { logger.debug('Observed device and local performance', { device: mobileOptimizationEnhancer.detectDevice(), metrics: performanceEnhancer.getAverageMetrics(), cache: performanceEnhancer.getCacheStats() }); }
}
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { void AppInitializer.initialize(); }, { once: true });
  else void AppInitializer.initialize();
}
export default AppInitializer;
