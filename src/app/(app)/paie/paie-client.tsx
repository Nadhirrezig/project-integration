"use client";

import { usePathname, useRouter } from "next/navigation";
import { Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFormAction } from "@/hooks/use-form-action";
import { calculerPaie } from "@/lib/actions/paie";
import { MOIS } from "@/lib/referentiels";

export function PeriodeSelect({ mois, annee, annees }: { mois: number; annee: number; annees: number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const aller = (m: number, a: number) => router.push(`${pathname}?mois=${m}&annee=${a}`);
  return (
    <div className="flex items-center gap-2">
      <Select value={String(mois)} onValueChange={(v) => aller(Number(v), annee)}>
        <SelectTrigger className="w-40 capitalize" aria-label="Mois"><SelectValue /></SelectTrigger>
        <SelectContent>
          {MOIS.map((m, i) => (
            <SelectItem key={m} value={String(i + 1)} className="capitalize">{m}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={String(annee)} onValueChange={(v) => aller(mois, Number(v))}>
        <SelectTrigger className="w-28" aria-label="Année"><SelectValue /></SelectTrigger>
        <SelectContent>
          {annees.map((a) => (
            <SelectItem key={a} value={String(a)}>{a}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function CalculerPaieForm({ mois, annee, dejaCalculee }: { mois: number; annee: number; dejaCalculee: boolean }) {
  const [, onSubmit, pending] = useFormAction(calculerPaie);
  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name="mois" value={mois} />
      <input type="hidden" name="annee" value={annee} />
      <Button type="submit" disabled={pending}>
        <Calculator /> {pending ? "Calcul en cours…" : dejaCalculee ? "Recalculer la paie" : "Calculer la paie"}
      </Button>
    </form>
  );
}
