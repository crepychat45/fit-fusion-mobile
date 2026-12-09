import { Link } from "react-router-dom";
import { Scale, Dumbbell, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";

export function TrainingRecordLinks({ security = false }: { security?: boolean }) {
  return <Reveal className="space-y-3 border-y border-border py-5"><h2 className="text-lg font-semibold">Your training journal</h2><div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/progress-tracker?tab=body"><Scale className="mr-2 h-4 w-4" />Body records</Link></Button><Button variant="outline" asChild><Link to="/progress-tracker?tab=strength"><Dumbbell className="mr-2 h-4 w-4" />Log strength sets</Link></Button>{security && <Button variant="outline" asChild><Link to="/settings?tab=security"><ShieldCheck className="mr-2 h-4 w-4" />Account protection</Link></Button>}</div></Reveal>;
}
