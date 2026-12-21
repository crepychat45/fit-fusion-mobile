import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Brain, Calendar, Shield } from 'lucide-react';
/** Explicit shortcuts: no automatic AI calls or private records in URLs. */
export function CoachTrainingLinks() {
  return <div className="mb-4 rounded-xl border bg-card p-3 text-card-foreground"><h2 className="text-sm font-semibold">Training & Coach tools</h2><p className="mb-3 mt-1 text-xs text-muted-foreground">Review recorded training, plan your week, or control what you share with the coach.</p><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" asChild><Link to="/coach?task=review"><Brain className="mr-1 h-4 w-4" />Review training</Link></Button><Button size="sm" variant="outline" asChild><Link to="/coach?task=plan"><Calendar className="mr-1 h-4 w-4" />Plan with Coach</Link></Button><Button size="sm" variant="outline" asChild><Link to="/coach"><Shield className="mr-1 h-4 w-4" />Coach workspace</Link></Button></div></div>;
}
