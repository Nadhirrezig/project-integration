"use client";

import { usePathname, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FieldError } from "@/components/field-error";
import { FormDialog } from "@/components/form-dialog";
import { creerSeance } from "@/lib/actions/seances";

export function FormationSelect({ formations, valeur }: { formations: { id: number; label: string }[]; valeur: number }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Select value={String(valeur)} onValueChange={(v) => router.push(`${pathname}?formation=${v}`)}>
      <SelectTrigger className="w-72" aria-label="Formation">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {formations.map((f) => (
          <SelectItem key={f.id} value={String(f.id)}>{f.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export type MatiereOption = { id: number; nom: string; enseignant: string | null; dejaCeJour: boolean };

export function AjouterSeanceDialog({
  formationId, date, dateLabel, heureDebut, heureFin, matieres, salleParDefaut,
}: {
  formationId: number; date: string; dateLabel: string; heureDebut: string; heureFin: string;
  matieres: MatiereOption[]; salleParDefaut: string;
}) {
  return (
    <FormDialog
      trigger={
        <button
          type="button"
          className="flex h-full min-h-20 w-full items-center justify-center rounded-md border border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary print:hidden"
          aria-label={`Ajouter une séance le ${dateLabel} à ${heureDebut}`}
        >
          <Plus className="size-4" />
        </button>
      }
      title="Planifier une séance"
      description={`${dateLabel} · ${heureDebut} – ${heureFin}`}
      action={creerSeance.bind(null, formationId)}
      submitLabel="Planifier"
    >
      {(state) => (
        <>
          <input type="hidden" name="date" value={date} />
          <input type="hidden" name="heureDebut" value={heureDebut} />
          <div className="space-y-2">
            <Label htmlFor="matiereId">Matière</Label>
            <Select name="matiereId" defaultValue={state.fields?.matiereId || undefined}>
              <SelectTrigger id="matiereId" className="w-full">
                <SelectValue placeholder="Choisir une matière…" />
              </SelectTrigger>
              <SelectContent>
                {matieres.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)} disabled={!m.enseignant || m.dejaCeJour}>
                    {m.nom}
                    <span className="text-xs text-muted-foreground">
                      — {m.dejaCeJour ? "déjà planifiée ce jour (R6b)" : (m.enseignant ?? "sans enseignant")}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError messages={state.errors?.matiereId} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="salle">Salle</Label>
            <Input id="salle" name="salle" defaultValue={state.fields?.salle ?? salleParDefaut} />
            <FieldError messages={state.errors?.salle} />
          </div>
        </>
      )}
    </FormDialog>
  );
}
