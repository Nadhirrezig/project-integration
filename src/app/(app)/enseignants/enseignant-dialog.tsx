"use client";

import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/field-error";
import { FormDialog } from "@/components/form-dialog";
import { creerEnseignant, modifierEnseignant } from "@/lib/actions/enseignants";

export type EnseignantValeurs = {
  id: number; nom: string; prenom: string; cin: string; adresse: string; telephone: string; email: string; specialite: string;
};

const CHAMPS: { k: keyof Omit<EnseignantValeurs, "id">; label: string; type?: string; large?: boolean; placeholder?: string }[] = [
  { k: "nom", label: "Nom" },
  { k: "prenom", label: "Prénom" },
  { k: "cin", label: "CIN", placeholder: "8 chiffres" },
  { k: "telephone", label: "Téléphone", placeholder: "8 chiffres" },
  { k: "email", label: "E-mail", type: "email", large: true },
  { k: "adresse", label: "Adresse", large: true },
  { k: "specialite", label: "Spécialité", large: true, placeholder: "Ex. Systèmes et réseaux" },
];

export function EnseignantDialog({ enseignant, variant = "button" }: { enseignant?: EnseignantValeurs; variant?: "button" | "icon" }) {
  const router = useRouter();
  const edition = !!enseignant;
  const trigger = !edition ? (
    <Button><Plus /> Ajouter</Button>
  ) : variant === "icon" ? (
    <Button variant="ghost" size="icon-sm" title="Modifier"><Pencil /><span className="sr-only">Modifier</span></Button>
  ) : (
    <Button variant="outline"><Pencil /> Modifier</Button>
  );

  return (
    <FormDialog
      trigger={trigger}
      title={edition ? "Modifier l'enseignant" : "Nouvel enseignant"}
      description={edition ? undefined : "Après l'ajout, enregistrez sa demande d'enseignement (CV et nombre d'heures)."}
      action={edition ? modifierEnseignant.bind(null, enseignant.id) : creerEnseignant}
      onSuccess={(res) => !edition && res.redirectTo && router.push(res.redirectTo)}
      className="sm:max-w-lg"
    >
      {(state) => (
        <div className="grid grid-cols-2 gap-4">
          {CHAMPS.map(({ k, label, type, large, placeholder }) => (
            <div key={k} className={large ? "col-span-2 space-y-2" : "space-y-2"}>
              <Label htmlFor={k}>{label}</Label>
              <Input id={k} name={k} type={type} placeholder={placeholder} defaultValue={state.fields?.[k] ?? enseignant?.[k]} />
              <FieldError messages={state.errors?.[k]} />
            </div>
          ))}
        </div>
      )}
    </FormDialog>
  );
}
