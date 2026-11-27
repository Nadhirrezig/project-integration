"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FieldError } from "@/components/field-error";
import { FormDialog } from "@/components/form-dialog";
import { justifierAbsenceEtudiant } from "@/lib/actions/seances";

export function JustifierDialog({ absenceId, etudiant }: { absenceId: number; etudiant: string }) {
  return (
    <FormDialog
      trigger={<Button size="sm" variant="outline"><Check /> Justifier</Button>}
      title="Justifier l'absence"
      description={etudiant}
      action={justifierAbsenceEtudiant.bind(null, absenceId)}
      submitLabel="Justifier"
    >
      {(state) => (
        <div className="space-y-2">
          <Label htmlFor="motif">Motif</Label>
          <Input id="motif" name="motif" defaultValue={state.fields?.motif} placeholder="Ex. certificat médical" autoFocus />
          <FieldError messages={state.errors?.motif} />
        </div>
      )}
    </FormDialog>
  );
}

/** Filtre par formation (paramètre ?formation= de l'URL). */
export function FiltreFormation({ formations }: { formations: { id: number; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const valeur = searchParams.get("formation") ?? "toutes";
  return (
    <Select
      value={valeur}
      onValueChange={(v) => {
        const p = new URLSearchParams(searchParams.toString());
        if (v === "toutes") p.delete("formation");
        else p.set("formation", v);
        router.replace(p.size ? `${pathname}?${p}` : pathname);
      }}
    >
      <SelectTrigger className="w-56" aria-label="Formation">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="toutes">Toutes les formations</SelectItem>
        {formations.map((f) => (
          <SelectItem key={f.id} value={String(f.id)}>{f.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
