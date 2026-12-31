import { useDesignSync } from "@/components/appearance/design-style-sync";
import { Button } from "@/components/ui/button";
import { Check, Layers, Sparkles, Waves, Zap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useDesignPrefs } from "@/hooks/use-design-prefs";
import { DESIGN_STYLES, DESIGN_GROUPS, designStyleInfo } from "@/lib/design-style";

export function DesignStylePanel() {
  const { prefs, update } = useDesignPrefs();
  const { sync, retry } = useDesignSync();
  const info = designStyleInfo(prefs.style);
  const glass = info.glass;

  return (
    <Card id="design-style">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Layers className="h-5 w-5 text-primary" />Themes</CardTitle>
        <CardDescription>Choose from 21 themes. Your choice applies to every page, tab and the admin panel immediately, and syncs to your account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="glass-preview rounded-2xl border p-4 sm:p-5" aria-label="Theme preview">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">Live preview</span>
          <p className="mt-2 text-lg font-semibold text-card-foreground">Your app. Your atmosphere.</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Readable text, coordinated colours and gentle motion follow your chosen theme across the app.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-border bg-card/90 px-3 py-1 text-xs font-medium text-card-foreground">{DESIGN_STYLES.find(style => style.id === prefs.style)?.name}</span>
            <span className="rounded-full border border-border bg-card/90 px-3 py-1 text-xs text-muted-foreground">{prefs.animations ? "Motion on" : "Still interface"}</span>
          </div>
        </div>
        <div role="status" aria-label="Design sync status" className="text-xs text-muted-foreground">
          {sync === "saved" ? "Saved to your account · other devices update live" : sync === "saving" ? "Saving to your account…" : sync === "loading" ? "Loading your account design…" : sync === "signed-out" ? "Saved on this device · sign in to sync" : "Applied on this device. Account sync failed."}
          {sync === "error" && <Button variant="ghost" size="sm" onClick={retry}>Retry design sync</Button>}
        </div>
        <p className="text-sm text-muted-foreground">{info.mode === "auto" ? "This theme follows your Light / Dark / System setting below." : `This theme always uses ${info.mode} mode. Choose a Classic, Colour or adaptive Glass theme to follow your mode setting.`}</p>
        <div role="radiogroup" aria-label="Themes" className="space-y-6">
          {DESIGN_GROUPS.map(group => <div key={group} className="space-y-3">
          <h3 className="text-sm font-semibold tracking-wide text-foreground">{group}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DESIGN_STYLES.filter(style => style.group === group).map(style => {
            const selected = prefs.style === style.id;
            return (
              <button
                key={style.id}
                type="button"
                role="radio"
                aria-label={style.name}
                aria-checked={selected}
                onClick={() => update({ style: style.id })}
                className={cn(
                  "flex min-h-[72px] items-center gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring",
                  selected ? "border-primary bg-primary/10" : "border-border bg-background/40 hover:bg-muted/50",
                )}
              >
                <span data-design-swatch={style.id} aria-hidden className="design-swatch h-11 w-11 shrink-0 rounded-md border border-border" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{style.name}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{style.description}</span>
                  <span className="mt-2 block text-xs font-medium text-primary">{style.mode === "auto" ? "Light & dark" : `${style.mode === "light" ? "Light" : "Dark"} mode`}{selected ? " · Applied" : ""}</span>
                </span>
                {selected && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
              </button>
            );
          })}
          </div></div>)}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="design-animations" className="flex items-center gap-2"><Zap className="h-4 w-4" />Animation effects</Label>
              <p className="mt-1 text-xs text-muted-foreground">Card, page and button motion. Turn off for a still interface.</p>
            </div>
            <Switch id="design-animations" checked={prefs.animations} onCheckedChange={animations => update({ animations })} />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="design-ambient" className="flex items-center gap-2"><Waves className="h-4 w-4" />Moving background glow</Label>
              <p className="mt-1 text-xs text-muted-foreground">{glass ? "A slow colour wash behind pages. Needs Animation effects on to move." : "Choose a Glass theme to use ambient glow."}</p>
            </div>
            <Switch id="design-ambient" checked={prefs.ambient} disabled={!glass} onCheckedChange={ambient => update({ ambient })} />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="design-blur" className="flex items-center gap-2"><Sparkles className="h-4 w-4" />Frosted glass blur</Label>
              <p className="mt-1 text-xs text-muted-foreground">Blurs what is behind cards. Turn off if scrolling feels slow on your phone.</p>
            </div>
            <Switch id="design-blur" disabled={!glass} checked={prefs.blur} onCheckedChange={blur => update({ blur })} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
