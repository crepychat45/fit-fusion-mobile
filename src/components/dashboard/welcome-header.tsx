import { useLiveHealth } from "@/hooks/use-live-health";
import { useEnhancedAuth } from "@/hooks/use-enhanced-auth";
import { useProfile } from "@/hooks/use-profile";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { TiltCard } from "@/components/ui/tilt-card";
import { Settings, ArrowUpRight, Flame, Dumbbell, Zap } from "lucide-react";

export function WelcomeHeader({ userName }: { userName?: string; showCompactProfile?: boolean }) {
  const live = useLiveHealth();
  const { user } = useEnhancedAuth();
  const { profile } = useProfile(user?.id, { enabled: !!user?.id });
  const navigate = useNavigate();
  const name = profile?.name || userName || user?.user_metadata?.name || user?.email?.split("@")[0] || "Athlete";
  const avatar = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return <header className="premium-hero-bg relative px-4 py-7 text-primary-foreground">
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center gap-3">
        <Avatar className="h-12 w-12 border-2 border-primary-foreground/30"><AvatarImage src={avatar || undefined} alt={name} /><AvatarFallback className="bg-primary-foreground/15 text-primary-foreground">{name.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1"><p className="text-xs text-primary-foreground/80">{greeting}</p><h1 className="truncate text-xl font-semibold">{name}</h1></div>
        <Button variant="ghost" size="icon" aria-label="Open settings" className="rounded-full text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" onClick={() => navigate("/settings")}><Settings /></Button>
      </div>
      <div className="mt-6 grid grid-cols-3 gap-3">
        {[
          { value: live.totalWorkouts, label: "Sessions", icon: Dumbbell },
          { value: live.streakDays, label: "Day streak", icon: Flame },
          { value: live.totalCalories, label: "Est. calories", icon: Zap },
        ].map((item, i) => <TiltCard key={item.label} index={i} className="border border-primary-foreground/20 bg-primary-foreground/10 p-3">
          <div className="flex items-center gap-2 text-xs text-primary-foreground/80"><item.icon className="h-3.5 w-3.5 shrink-0" />{item.label}</div>
          <div data-sensitive tabIndex={0} className="mt-2 rounded text-2xl font-semibold tabular-nums">{live.loading ? "—" : item.value.toLocaleString()}</div>
        </TiltCard>)}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-primary-foreground/20 pt-3">
        <p className="text-xs text-primary-foreground/80">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</p>
        <Button size="sm" variant="ghost" className="h-8 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" onClick={() => navigate("/workouts")}>Train today<ArrowUpRight className="h-4 w-4" /></Button>
      </div>
    </div>
  </header>;
}
