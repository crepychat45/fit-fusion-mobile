import React, { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, useLocation , Navigate} from "react-router-dom";
import { AppWrapper } from "./components/app-wrapper";
import { ProtectedRoute } from "./components/auth/protected-route";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ErrorBoundary } from "@/components/common/error-boundary";
import { clearAppCaches, isRecoverableResourceError, markAppReady, recoverApp } from "@/utils/app-recovery";
import { BootLoader } from "@/components/common/boot-loader";
import { prefetchAllRoutes } from "@/utils/route-prefetch";
import { SEOManager } from "@/components/seo-manager";
import { AppLockGate } from "@/components/security/app-lock-gate";
import { PrivacyShield } from "@/components/security/privacy-shield";
import { useDesignPrefs } from "@/hooks/use-design-prefs";
import { DesignStyleSync } from "@/components/appearance/design-style-sync";
import { NativeShell } from "@/components/native/native-shell";
import { SuperAdminGuard } from "@/components/admin/super-admin-guard";
import { AdminPasswordGate } from "@/components/admin/admin-password-gate";

import { GlobalAnnouncementBanner } from "@/components/admin/global-announcement-banner";
import { AdminNotificationListener } from "@/hooks/use-admin-notifications";
import { RemoteConfigProvider } from "@/hooks/use-remote-config";
import { MaintenanceGate } from "@/components/admin/feature-gate";


/**
 * Route fallback. The full boot splash is only used for the very first
 * (cold) load; later navigations show nothing for a short grace period and
 * then a light, non-jarring placeholder — no full-screen flash.
 */
let coldBoot = true;
const Loader: React.FC = () => {
  const [firstLoad] = useState(() => coldBoot);
  const [show, setShow] = useState(() => coldBoot);

  useEffect(() => {
    coldBoot = false;
    if (firstLoad) return;
    const t = window.setTimeout(() => setShow(true), 180);
    return () => window.clearTimeout(t);
  }, [firstLoad]);

  if (firstLoad) return <BootLoader />;
  if (!show) return null;
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
    </div>
  );
};

const lazyWithRetry = <T extends React.ComponentType<any>>(importer: () => Promise<{ default: T }>) =>
  lazy(() =>
    importer()
      .then((module) => {
        markAppReady();
        return module;
      })
      .catch(async (error) => {
        if (isRecoverableResourceError(error)) {
          await clearAppCaches();

          try {
            const retryModule = await importer();
            markAppReady();
            return retryModule;
          } catch (retryError) {
            await recoverApp("lazy route import failed after retry", retryError);
            throw retryError;
          }
        }

        throw error;
      })
  );

// Lazy load pages
const Index = lazyWithRetry(() => import("./pages/Index"));
const Workouts = lazyWithRetry(() => import("./pages/workouts"));
const WorkoutDetail = lazyWithRetry(() => import("./pages/workout-detail"));
const WorkoutPlans = lazyWithRetry(() => import("./pages/workout-plans"));
const CreateWorkout = lazyWithRetry(() => import("./pages/create-workout"));
const SchedulePage = lazyWithRetry(() => import("./pages/schedule"));
const WorkoutSession = lazyWithRetry(() => import("./pages/workout-session"));
const Community = lazyWithRetry(() => import("./pages/community"));
const ExerciseDetail = lazyWithRetry(() => import("./pages/exercise-detail"));
const Progress = lazyWithRetry(() => import("./pages/progress"));
const Profile = lazyWithRetry(() => import("./pages/profile"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
const Settings = lazyWithRetry(() => import("./pages/settings"));
const About = lazyWithRetry(() => import("./pages/about"));
const AppUpdates = lazyWithRetry(() => import("./pages/app-updates"));
const NotificationsPage = lazyWithRetry(() => import("./pages/notifications"));
const Privacy = lazyWithRetry(() => import("./pages/privacy"));
const Help = lazyWithRetry(() => import("./pages/help"));
const SmartwatchSettings = lazyWithRetry(() => import("./pages/smartwatch-settings"));
const ExportData = lazyWithRetry(() => import("./pages/export-data"));
const Subscription = lazyWithRetry(() => import("./pages/subscription"));
const CoachPage = lazyWithRetry(() => import("./pages/coach"));
const ChatPage = lazyWithRetry(() => import("./pages/chat"));
const AuthPage = lazyWithRetry(() => import("./components/auth/auth-page"));
const ResetPassword = lazyWithRetry(() => import("./pages/reset-password"));
const AuthCallback = lazyWithRetry(() => import("./pages/auth-callback"));
const TermsOfService = lazyWithRetry(() => import("./pages/terms-of-service"));
const PrivacyPolicy = lazyWithRetry(() => import("./pages/privacy-policy"));
const RefundPolicy = lazyWithRetry(() => import("./pages/refund-policy"));
const Pricing = lazyWithRetry(() => import("./pages/pricing"));
const Onboarding = lazyWithRetry(() => import("./pages/onboarding"));
const ToolsPage = lazyWithRetry(() => import("./pages/tools"));
const ProgressTrackerPage = lazyWithRetry(() => import("./pages/progress-tracker"));
const NutritionPage = lazyWithRetry(() => import("./pages/nutrition"));
const VaultPage = lazyWithRetry(() => import("./pages/vault"));
const OAuthConsent = lazyWithRetry(() => import("./pages/OAuthConsent"));
const AIWorkoutGenerator = lazyWithRetry(() => import("./pages/ai-workout-generator"));
const PublicFitnessCard = lazyWithRetry(() => import("./pages/public-fitness-card"));
const FitAssistant = lazyWithRetry(() => import("./components/fit-assistant").then(m => ({ default: m.FitAssistant })));
const AdminPage = lazyWithRetry(() => import("./pages/admin"));
const RemoteUpdateDrawer = lazyWithRetry(() =>
  import("./components/admin/remote-update-drawer").then((m) => {
    // A stale/partial chunk can resolve without the export — turn that into a
    // recoverable chunk error so caches are cleared and the import retried.
    if (!m?.RemoteUpdateDrawer) {
      throw new Error("Loading chunk failed: remote-update-drawer export missing");
    }
    return { default: m.RemoteUpdateDrawer };
  })
);
const PerfDiagnosticsPanel = lazyWithRetry(() => import("./components/perf-diagnostics-panel"));


const P: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ErrorBoundary>
    <Suspense fallback={<Loader />}>{children}</Suspense>
  </ErrorBoundary>
);

const AppContent: React.FC = () => {
  const location = useLocation();
  const { prefs: design } = useDesignPrefs();
  const systemReducedMotion = useReducedMotion();
  const animatePages = design.animations && !systemReducedMotion;
  const [assistantEnabled, setAssistantEnabled] = useState(false);

  useEffect(() => {
    const enableAssistant = () => setAssistantEnabled(true);
    const timeout = window.setTimeout(enableAssistant, 3500);
    // Pre-warm route chunks during idle so navigations feel instant
    const prefetchTimeout = window.setTimeout(() => prefetchAllRoutes(), 5200);
    return () => {
      window.clearTimeout(timeout);
      window.clearTimeout(prefetchTimeout);
    };
  }, []);

  return (
    <>
      <SEOManager>
      <NativeShell />
      <GlobalAnnouncementBanner />
      <AdminNotificationListener />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={animatePages ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: animatePages ? 0.18 : 0, ease: "easeOut" }}
        >
        <Routes location={location}>
          {/* Public */}
          <Route path="/" element={<P><Index /></P>} />
          <Route path="/auth" element={<P><AuthPage /></P>} />
          <Route path="/reset-password" element={<P><ResetPassword /></P>} />
          <Route path="/auth/callback" element={<P><AuthCallback /></P>} />
          <Route path="/terms-of-service" element={<P><TermsOfService /></P>} />
          <Route path="/privacy-policy" element={<P><PrivacyPolicy /></P>} />
          <Route path="/refund-policy" element={<P><RefundPolicy /></P>} />
          <Route path="/pricing" element={<P><Pricing /></P>} />
          <Route path="/onboarding" element={<P><Onboarding /></P>} />
          <Route path="/.lovable/oauth/consent" element={<P><OAuthConsent /></P>} />
          <Route path="/tools/ai-workout-generator" element={<P><AIWorkoutGenerator /></P>} />
          <Route path="/card/:userId" element={<P><PublicFitnessCard /></P>} />

          {/* Protected */}
          <Route path="/workouts" element={<ProtectedRoute><P><Workouts /></P></ProtectedRoute>} />
          <Route path="/workout-plans" element={<ProtectedRoute><P><WorkoutPlans /></P></ProtectedRoute>} />
          <Route path="/create-workout" element={<ProtectedRoute><P><CreateWorkout /></P></ProtectedRoute>} />
          <Route path="/schedule" element={<ProtectedRoute><P><SchedulePage /></P></ProtectedRoute>} />
          <Route path="/workout-detail/:id" element={<ProtectedRoute><P><WorkoutDetail /></P></ProtectedRoute>} />
          <Route path="/workout-session/:id" element={<ProtectedRoute><P><WorkoutSession /></P></ProtectedRoute>} />
          <Route path="/community" element={<ProtectedRoute><P><Community /></P></ProtectedRoute>} />
          <Route path="/exercise/:workoutId/:exerciseId" element={<ProtectedRoute><P><ExerciseDetail /></P></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><P><Progress /></P></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><P><Profile /></P></ProtectedRoute>} />
          <Route path="/coach" element={<ProtectedRoute><P><CoachPage /></P></ProtectedRoute>} />
          <Route path="/chat" element={<ProtectedRoute><P><ChatPage /></P></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><P><Settings /></P></ProtectedRoute>} />
          <Route path="/about" element={<ProtectedRoute><P><About /></P></ProtectedRoute>} />
          <Route path="/app-updates" element={<ProtectedRoute><P><AppUpdates /></P></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><P><NotificationsPage /></P></ProtectedRoute>} />
          <Route path="/privacy" element={<ProtectedRoute><P><Privacy /></P></ProtectedRoute>} />
          <Route path="/help" element={<ProtectedRoute><P><Help /></P></ProtectedRoute>} />
          <Route path="/wearables" element={<Navigate to="/smartwatch-settings" replace />} />
          <Route path="/smartwatch-settings" element={<ProtectedRoute><P><SmartwatchSettings /></P></ProtectedRoute>} />
          <Route path="/export-data" element={<ProtectedRoute><P><ExportData /></P></ProtectedRoute>} />
          <Route path="/subscription" element={<ProtectedRoute><P><Subscription /></P></ProtectedRoute>} />
          <Route path="/tools" element={<ProtectedRoute><P><ToolsPage /></P></ProtectedRoute>} />
          <Route path="/progress-tracker" element={<ProtectedRoute><P><ProgressTrackerPage /></P></ProtectedRoute>} />
          <Route path="/nutrition" element={<ProtectedRoute><P><NutritionPage /></P></ProtectedRoute>} />
          <Route path="/vault" element={<ProtectedRoute><P><VaultPage /></P></ProtectedRoute>} />

          <Route path="/admin" element={<AdminPasswordGate><SuperAdminGuard><P><AdminPage /></P></SuperAdminGuard></AdminPasswordGate>} />

          <Route path="*" element={<P><NotFound /></P>} />
        </Routes>
        </motion.div>
      </AnimatePresence>
      {assistantEnabled && location.pathname !== "/chat" && (
        <Suspense fallback={null}>
          <FitAssistant />
        </Suspense>
      )}
      {/* Non-critical overlays: isolated so a chunk failure can never crash the app */}
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <RemoteUpdateDrawer />
        </Suspense>
      </ErrorBoundary>
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <PerfDiagnosticsPanel />
        </Suspense>
      </ErrorBoundary>
      </SEOManager>
    </>
  );
};


const App: React.FC = () => (
  <ErrorBoundary>
    <AppWrapper>
      <RemoteConfigProvider>
        <DesignStyleSync>
        <PrivacyShield />
        <AppLockGate>
          <MaintenanceGate>
            <AppContent />
          </MaintenanceGate>
        </AppLockGate>
        </DesignStyleSync>
      </RemoteConfigProvider>
    </AppWrapper>
  </ErrorBoundary>
);


export default App;
