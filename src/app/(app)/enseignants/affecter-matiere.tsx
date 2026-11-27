"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFormAction } from "@/hooks/use-form-action";
import { affecterMatiere } from "@/lib/actions/enseignants";

/** Affectation d'une matière sans formateur à l'enseignant (R6a). */
export function AffecterMatiereForm({ enseignantId, matieres }: { enseignantId: number; matieres: { id: number; nom: string }[] }) {
  const [valeur, setValeur] = useState("");
  const [, onSubmit, pending] = useFormAction(affecterMatiere.bind(null, enseignantId), () => setValeur(""));
  return (
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <Select name="matiereId" value={valeur} onValueChange={setValeur}>
        <SelectTrigger className="w-72" aria-label="Matière à affecter">
          <SelectValue placeholder={matieres.length ? "Choisir une matière non affectée…" : "Toutes les matières ont un formateur"} />
        </SelectTrigger>
        <SelectContent>
          {matieres.map((m) => (
            <SelectItem key={m.id} value={String(m.id)}>{m.nom}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" variant="outline" disabled={pending || !valeur}>
        <Plus /> Affecter
      </Button>
    </form>
  );
}
