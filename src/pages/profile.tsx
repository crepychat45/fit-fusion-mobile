import { CoachTrainingLinks } from "@/components/coach-training-links";
import { TrainingRecordLinks } from "@/components/body/training-record-links";
import { ProfileToolkit } from "@/components/extras/page-toolkits";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useWorkoutHistory } from "@/hooks/use-workout-history";
import { achievementsFor, categoryBalance, levelFor, trainingScore, xpFor, MONTHLY_SESSION_TARGET } from "@/lib/profile-progress";
import { getAllWorkouts } from "@/data/workouts";
import { TiltCard } from "@/components/ui/tilt-card";
import { Lock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileNav } from "@/components/mobile-nav";
import { ProfileEditor } from "@/components/profile-editor";
import { useToast } from "@/components/ui/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, CreditCard, Settings, User, Bell, Trophy, Activity, Share2, Target, Sparkles, Apple, PlugZap, HeartPulse, Download } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BodyMetricsWidget } from "@/components/profile/body-metrics-widget";
import { ActivityHeatmap } from "@/components/profile/activity-heatmap";
import { WeeklyPulseWidget } from "@/components/profile/weekly-pulse-widget";
import { VitalityRingsWidget } from "@/components/profile/vitality-rings-widget";
import { ProfileTabExtras } from "@/components/profile/profile-tab-extras";
import { ProfileHub } from "@/components/profile/profile-hub";
import { MobileAppDownloadCard } from "@/components/profile/mobile-app-download-card";
import { AdminAabDownloadCard } from "@/components/profile/admin-aab-download-card";
import { APP_VERSION, getInstalledVersion } from "@/lib/app-version";
import { ProfilePhotoUpload } from "@/components/profile-photo-upload";
import { useProfile } from "@/hooks/use-profile";
import { FitnessIDCard } from "@/components/profile/fitness-id-card";
import { SecurityPanel } from "@/components/profile/security-panel";
import { PrivacySecurityExtras } from "@/components/profile/privacy-security-extras";
import { RecoveryQuestionsCard } from "@/components/security/recovery-questions-card";
import { ProfilePowerExtras } from "@/components/profile/profile-power-extras";
import { supabase } from "@/integrations/supabase/client";

import { AwardsExtras } from "@/components/profile/awards-extras";
import { StatsExtras } from "@/components/profile/stats-extras";
import { ProfileInsightsWidget } from "@/components/profile/profile-insights-widget";
import { useEnhancedAuth } from "@/hooks/use-enhanced-auth";
import { PersonalRecordsCard } from "@/components/profile/personal-records-card";
import { BadgesCollection } from "@/components/profile/badges-collection";
import { NutritionSummary } from "@/components/profile/nutrition-summary";
import { GoalsTracker } from "@/components/profile/goals-tracker";
import { DevicesPanel } from "@/components/profile/devices-panel";
import {
  SecurityFusionPanel, AwardsFusionPanel, StatsFusionPanel, NutritionFusionPanel,
  GoalsFusionPanel, DevicesFusionPanel, WellnessFusionPanel,
} from "@/components/profile/profile-fusion-extras";

const Profile = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useEnhancedAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [currentVersion, setCurrentVersion] = useState(() => getInstalledVersion());
  // Every number on this page comes from the account's recorded workout sessions.
  const history = useWorkoutHistory();
  const localStats = useMemo(() => ({
    workoutsCompleted: history.stats.totalSessions,
    streakDays: history.stats.currentStreak,
    caloriesBurned: history.stats.estimatedCalories,
  }), [history.stats]);
  const xp = xpFor(history.stats);
  const level = levelFor(xp);
  const achievements = useMemo(() => achievementsFor(history.stats), [history.stats]);
  const score = trainingScore(history.stats);
  const balance = useMemo(() => {
    const categories = new Map(getAllWorkouts().map((w) => [w.id, w.category as string]));
    return categoryBalance(history.sessions, (id) => categories.get(id));
  }, [history.sessions]);
  const {
    profile: cloudProfile,
    isLoading: profileLoading,
    error: profileError,
    refetch: refetchProfile,
    updateProfile,
  } = useProfile(user?.id, { enabled: !!user?.id });

  // Redirect unauthenticated users; never render profile UI without a user.
  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth", { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    const syncVersion = () => setCurrentVersion(getInstalledVersion());
    window.addEventListener("versionUpdated", syncVersion);
    return () => window.removeEventListener("versionUpdated", syncVersion);
  }, []);

  const userEmail = user?.email ?? "";
  const displayName = cloudProfile?.name || user?.user_metadata?.name || user?.email?.split("@")[0] || "User";
  const displayAvatar = cloudProfile?.avatar_url || null;

  const handleAvatarUpdate = useCallback((url: string | null) => {
    if (!user) return;
    updateProfile.mutate({ avatar_url: url || null } as never);
    window.dispatchEvent(new Event("profileUpdated"));
  }, [updateProfile, user]);

  const handleShare = useCallback(async () => {
    const shareData = {
      title: "My FitFusion Progress",
      text: `💪 ${localStats.workoutsCompleted || 0} workouts • 🔥 ${localStats.streakDays || 0}-day streak on FitFusion!`,
      url: window.location.origin,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
        toast({ title: "Copied", description: "Progress copied to clipboard" });
      }
    } catch {
      // user cancelled
    }
  }, [localStats, toast]);

  const exportProfile = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase.from("workout_sessions").select("completed_at,duration_minutes,calories_burned,notes")
      .eq("user_id", user.id).order("completed_at", { ascending: false }).limit(1000);
    if (error) { toast({ title: "Export unavailable", description: error.message, variant: "destructive" }); return; }
    const payload = { exportedAt: new Date().toISOString(), profile: { name: cloudProfile?.name, fitnessGoals: cloudProfile?.fitness_goals }, sessions: data ?? [] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "fitxfusion-my-fitness-data.json"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ title: "Fitness data exported", description: "Keep this file private; it includes your workout history." });
  }, [user?.id, cloudProfile, toast]);

  // Skeleton loader — prevents flicker and demo-value flash on refresh.
  if (authLoading || (user && profileLoading && !cloudProfile)) {
    return (
      <div className="min-h-screen bg-background pb-24">
        <div className="pt-12 pb-8 px-4 bg-gradient-to-br from-primary/80 via-primary/60 to-accent-foreground/60">
          <div className="flex items-center gap-4 mb-5">
            <div className="h-28 w-28 rounded-full bg-primary-foreground/20 animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-6 w-32 bg-primary-foreground/20 rounded animate-pulse" />
              <div className="h-4 w-48 bg-primary-foreground/15 rounded animate-pulse" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-primary-foreground/10 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="px-4 py-5 space-y-3">
          <div className="h-10 rounded-xl bg-muted/40 animate-pulse" />
          <div className="h-48 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-64 rounded-xl bg-muted/30 animate-pulse" />
        </div>
      </div>
    );
  }
  if (!user) return null;

  // If the profile failed to load (network etc.), show a retry surface.
  if (profileError && !cloudProfile) {
    return (
      <div className="min-h-screen bg-background pb-24 flex items-center justify-center px-4">
        <Card className="max-w-md w-full border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base">Couldn't load your profile</CardTitle>
            <CardDescription>
              {(profileError as Error)?.message || "Please check your connection and try again."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => refetchProfile()} className="w-full">Retry</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 premium-hero-bg" />
        <div className="absolute inset-0 bg-gradient-to-t from-background/20 to-transparent" />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative pt-12 pb-8 px-4 text-primary-foreground">
          <div className="flex items-center gap-4 mb-5">
            <ProfilePhotoUpload
              name={displayName}
              initialImage={displayAvatar}
              size="lg"
              onImageUpdate={(url) => handleAvatarUpdate(url || null)}
            />
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold truncate">Profile</h1>
              <p className="text-primary-foreground/70 text-sm truncate">Welcome, {displayName} 👋</p>
              <div className="flex items-center gap-1.5 mt-1">
                <Badge className="bg-primary-foreground/20 text-primary-foreground border-primary-foreground/30 text-[10px] h-5">
                  v{currentVersion}{currentVersion === APP_VERSION ? "" : " ↑"}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[10px] text-primary-foreground/90 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                  onClick={handleShare}
                >
                  <Share2 className="h-3 w-3 mr-1" />Share
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { value: localStats.workoutsCompleted || 0, label: "Workouts" },
              { value: localStats.streakDays || 0, label: "Streak" },
              { value: (localStats.caloriesBurned || 0).toLocaleString(), label: "Est. calories" },
            ].map((s, i) => (
              <TiltCard key={s.label} index={i} max={8} className="bg-primary-foreground/10 backdrop-blur-sm p-3 text-center border border-primary-foreground/15 card-premium">
                <div data-sensitive tabIndex={0} className="text-xl font-bold leading-tight rounded">{s.value}</div>
                <div className="text-[10px] text-primary-foreground/80">{s.label}</div>
              </TiltCard>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="px-4 py-5">
        <CoachTrainingLinks />
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full max-w-4xl mx-auto">
          <TabsList className="grid grid-cols-4 sm:grid-cols-8 mb-5 bg-muted/40 backdrop-blur-sm rounded-xl h-auto gap-1 p-1">
            <TabsTrigger value="profile" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><User className="h-3.5 w-3.5 mr-1" />Profile</TabsTrigger>
            <TabsTrigger value="security" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Shield className="h-3.5 w-3.5 mr-1" />Security</TabsTrigger>
            <TabsTrigger value="achievements" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Trophy className="h-3.5 w-3.5 mr-1" />Awards</TabsTrigger>
            <TabsTrigger value="stats" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Activity className="h-3.5 w-3.5 mr-1" />Stats</TabsTrigger>
            <TabsTrigger value="nutrition" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Apple className="h-3.5 w-3.5 mr-1" />Nutrition</TabsTrigger>
            <TabsTrigger value="goals" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Target className="h-3.5 w-3.5 mr-1" />Goals</TabsTrigger>
            <TabsTrigger value="devices" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><PlugZap className="h-3.5 w-3.5 mr-1" />Devices</TabsTrigger>
            <TabsTrigger value="wellness" className="text-[11px] rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><HeartPulse className="h-3.5 w-3.5 mr-1" />Wellness</TabsTrigger>
          </TabsList>

          <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>

              <TabsContent value="profile" className="space-y-4 mt-0">
                <FitnessIDCard
                  name={displayName}
                  email={userEmail || undefined}
                  avatarUrl={displayAvatar}
                  memberSince={cloudProfile?.created_at ? new Date(cloudProfile.created_at).getFullYear().toString() : undefined}
                  level={level.level}
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                  fitnessScore={score}
                  scoreLabel="Training"
                  goal={cloudProfile?.fitness_goals?.[0] || "Stay Fit"}
                  userId={user?.id ?? null}
                />
                <ProfileInsightsWidget
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                />
                <ProfileHub email={userEmail} displayName={displayName} userId={user?.id ?? null} />
                <div id="profile-editor" />
                <ProfileEditor onSave={() => toast({ title: "✅ Profile Updated" })} />
                <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border/40 py-4">
                  <div><p className="text-sm font-semibold">Your fitness data</p><p className="text-xs text-muted-foreground">Export your profile goals and saved workout sessions. Only you can download this file.</p></div>
                  <Button variant="outline" onClick={exportProfile}><Download className="mr-2 h-4 w-4" />Export data</Button>
                </div>
                <Card className="border-border/20 bg-card/60 backdrop-blur-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base"><Settings className="h-4 w-4" />Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        { icon: Settings, label: "Settings", desc: "App preferences", href: "/settings", badge: `v${currentVersion}` },
                        { icon: Shield, label: "Privacy", desc: "Data protection", href: "/privacy" },
                        { icon: CreditCard, label: "Subscription", desc: "Manage billing", href: "/subscription" },
                        { icon: Bell, label: "Notifications", desc: "Alert preferences", href: "/notifications" },
                      ].map((item, i) => (
                        <TiltCard key={item.label} index={i} className="rounded-xl">
                        <Button variant="outline" className="w-full justify-between h-auto p-3 rounded-xl border-border/20 bg-card/40 hover:bg-card/60"
                          onClick={() => navigate(item.href)}>
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 rounded-lg bg-primary/10"><item.icon className="h-4 w-4 text-primary" /></div>
                            <div className="text-left">
                              <div className="text-sm font-medium text-foreground">{item.label}</div>
                              <div className="text-[10px] text-muted-foreground">{item.desc}</div>
                            </div>
                          </div>
                          {item.badge && <Badge variant="outline" className="text-[10px] h-5">{item.badge}</Badge>}
                        </Button>
                        </TiltCard>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Lots of new features: identity, milestones, prefs, connections, sharing, danger zone */}
                <MobileAppDownloadCard />
                <AdminAabDownloadCard />
                <ProfilePowerExtras />
                <ProfileTabExtras />
              </TabsContent>

              <TabsContent value="security" className="space-y-3 mt-0">
                <SecurityPanel userEmail={userEmail} />
                <RecoveryQuestionsCard />
                <PrivacySecurityExtras userEmail={userEmail} />
                <SecurityFusionPanel />
              </TabsContent>



              <TabsContent value="achievements" className="space-y-3 mt-0">
                {/* Level and achievements from recorded sessions */}
                <TiltCard index={0}>
                  <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-accent/5">
                    <CardContent className="pt-5 pb-4">
                      <div className="flex items-center gap-4">
                        <div className="relative shrink-0">
                          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-accent-foreground flex items-center justify-center shadow-lg">
                            <span className="text-2xl font-black text-primary-foreground">{level.level}</span>
                          </div>
                          <div className="absolute -bottom-1 -right-1 bg-accent text-accent-foreground text-[9px] font-bold px-1.5 py-0.5 rounded-full">LVL</div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base font-bold text-foreground">Level {level.level}</h3>
                          <p className="text-xs text-muted-foreground mb-2">{level.into} / {level.needed} XP to next level · {xp.toLocaleString()} XP total</p>
                          <div className="w-full bg-muted/40 rounded-full h-2" role="progressbar" aria-label="Level progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={level.percent}>
                            <div className="progress-shine bg-primary h-2 rounded-full transition-all duration-700" style={{ width: `${level.percent}%` }} />
                          </div>
                          <p className="mt-2 text-[11px] text-muted-foreground">50 XP per finished session, 20 XP per day of your current streak.</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TiltCard>

                <Card className="border-border/20 bg-card/60">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Achievements</CardTitle>
                    <CardDescription className="text-sm">{achievements.filter((a) => a.earned).length} of {achievements.length} earned from your recorded sessions</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {achievements.map((a, i) => (
                        <TiltCard key={a.id} index={i} max={8} data-testid={`achievement-${a.id}`}
                          className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-center ${a.earned ? "border-primary/40 bg-primary/10" : "border-border/30 bg-muted/20"}`}>
                          {a.earned ? <CheckCircle2 className="h-6 w-6 text-primary" /> : <Lock className="h-6 w-6 text-muted-foreground" />}
                          <h4 className="text-sm font-medium text-foreground">{a.label}</h4>
                          <p className="text-[10px] text-muted-foreground">{a.earned ? "Earned" : `${a.value} / ${a.target}`}</p>
                          <div className="w-full bg-muted/40 rounded-full h-1" aria-hidden="true"><div className="bg-primary h-1 rounded-full transition-all duration-700" style={{ width: `${a.percent}%` }} /></div>
                        </TiltCard>
                      ))}
                    </div>
                  </CardContent>
                </Card>
                <AwardsExtras
                  xp={xp}
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                />
                <BadgesCollection
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                />
                <AwardsFusionPanel />
              </TabsContent>

              <TabsContent value="stats" className="space-y-3 mt-0">
                <StatsFusionPanel
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                />
                <StatsExtras
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                />
                <PersonalRecordsCard
                  workouts={localStats.workoutsCompleted || 0}
                  streak={localStats.streakDays || 0}
                  calories={localStats.caloriesBurned || 0}
                />
                {/* Liquid Glass Vitality Rings — new */}
                <VitalityRingsWidget />

                {/* Body Metrics & Goals */}
                <BodyMetricsWidget />

                {/* Weekly Pulse — new in v7.0 */}
                <WeeklyPulseWidget />

                {/* Year-in-review activity heatmap */}
                <ActivityHeatmap />




                {/* Training score from the last 30 days of recorded sessions */}
                <TiltCard index={0}>
                  <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-accent/5">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" />Training score</CardTitle>
                      <CardDescription className="text-sm">{history.stats.thisMonth} of {MONTHLY_SESSION_TARGET} sessions in the last 30 days (three a week)</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-5">
                        <div className="relative w-20 h-20 shrink-0">
                          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" role="img" aria-label={`Training score ${score} out of 100`}>
                            <circle cx="40" cy="40" r="35" fill="none" className="stroke-muted/30" strokeWidth="6" />
                            <circle cx="40" cy="40" r="35" fill="none" className="stroke-primary transition-all duration-700" strokeWidth="6" strokeDasharray={`${score * 2.2} 220`} strokeLinecap="round" />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center"><span data-testid="training-score" className="text-xl font-black text-foreground">{score}</span></div>
                        </div>
                        <div className="flex-1 space-y-2 min-w-0">
                          {balance.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No sessions recorded in the last 30 days. Finish a workout to see your training mix here.</p>
                          ) : balance.map((b) => (
                            <div key={b.category} className="flex items-center gap-2">
                              <span className="text-[11px] text-muted-foreground w-20 capitalize truncate">{b.category}</span>
                              <div className="flex-1 bg-muted/30 rounded-full h-1.5"><div className="bg-primary h-1.5 rounded-full transition-all duration-700" style={{ width: `${Math.round((b.count / balance[0].count) * 100)}%` }} /></div>
                              <span className="text-[11px] font-bold text-foreground w-6 text-right">{b.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TiltCard>

                <Card className="border-border/20 bg-card/60 backdrop-blur-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Fitness Statistics</CardTitle>
                    <CardDescription className="text-sm">Your journey at a glance</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3 mb-3">
                      <div className="p-3 bg-muted/30 rounded-xl">
                        <div className="text-xl font-bold text-primary">{localStats.workoutsCompleted || 0}</div>
                        <div className="text-xs text-muted-foreground">Total Workouts</div>
                      </div>
                      <div className="p-3 bg-muted/30 rounded-xl">
                        <div className="text-xl font-bold text-primary">{localStats.streakDays || 0}</div>
                        <div className="text-xs text-muted-foreground">Current Streak</div>
                      </div>
                    </div>
                    <div className="p-3 bg-gradient-to-r from-primary/5 to-accent/5 rounded-xl">
                      <div data-sensitive tabIndex={0} className="text-xl font-bold text-primary rounded">{(localStats.caloriesBurned || 0).toLocaleString()}</div>
                      <div className="text-xs text-muted-foreground">Estimated calories from recorded sessions</div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="nutrition" className="space-y-3 mt-0">
                <NutritionSummary />
                <NutritionFusionPanel />
              </TabsContent>

              <TabsContent value="goals" className="space-y-3 mt-0">
                <GoalsTracker />
                <GoalsFusionPanel />
              </TabsContent>

              <TabsContent value="devices" className="space-y-3 mt-0">
                <DevicesPanel />
                <DevicesFusionPanel />
              </TabsContent>

              <TabsContent value="wellness" className="space-y-3 mt-0">
                <WellnessFusionPanel />
              </TabsContent>

            </motion.div>
          </AnimatePresence>
        </Tabs>
      </div>

      <div className="px-4"><TrainingRecordLinks security /></div>
      <ProfileToolkit />
      <MobileNav />
    </div>
  );
};

export default Profile;
