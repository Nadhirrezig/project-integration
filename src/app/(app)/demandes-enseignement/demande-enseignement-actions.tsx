"use client";

import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ActionButton } from "@/components/action-button";
import { FieldError } from "@/components/field-error";
import { FormDialog } from "@/components/form-dialog";
import {
  accepterDemandeEnseignement, creerDemandeEnseignement, refuserDemandeEnseignement,
} from "@/lib/actions/enseignants";

export type EnseignantChoix = { id: number; label: string };

/** R8 : demande d'enseignement = CV (résumé + PDF facultatif) + nombre d'heures proposé. */
export function NouvelleDemandeEnseignementDialog({
  enseignants, enseignant,
}: { enseignants?: EnseignantChoix[]; enseignant?: EnseignantChoix }) {
  return (
    <FormDialog
      trigger={<Button><Plus /> Nouvelle demande</Button>}
      title="Nouvelle demande d'enseignement"
      description="La demande est créée à l'état « En attente »."
      action={creerDemandeEnseignement}
      submitLabel="Créer la demande"
      className="sm:max-w-lg"
    >
      {(state) => (
        <>
          <div className="space-y-2">
            <Label htmlFor="enseignantId">Enseignant</Label>
            {enseignant ? (
              <>
                <input type="hidden" name="enseignantId" value={enseignant.id} />
                <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm">{enseignant.label}</p>
              </>
            ) : (
              <Select name="enseignantId" defaultValue={state.fields?.enseignantId || undefined}>
                <SelectTrigger id="enseignantId" className="w-full">
                  <SelectValue placeholder={enseignants?.length ? "Choisir un enseignant…" : "Aucun enseignant sans demande active"} />
                </SelectTrigger>
                <SelectContent>
                  {enseignants?.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>{e.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <FieldError messages={state.errors?.enseignantId} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cv">Résumé du CV</Label>
            <Textarea id="cv" name="cv" rows={4} defaultValue={state.fields?.cv} placeholder="Diplômes, expérience, compétences…" />
            <FieldError messages={state.errors?.cv} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cvFichier">CV (PDF, facultatif)</Label>
              <Input id="cvFichier" name="cvFichier" type="file" accept="application/pdf,.pdf" />
              <FieldError messages={state.errors?.cvFichier} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nbHeuresPropose">Nombre d&apos;heures proposé</Label>
              <Input id="nbHeuresPropose" name="nbHeuresPropose" type="number" min={1} defaultValue={state.fields?.nbHeuresPropose} />
              <FieldError messages={state.errors?.nbHeuresPropose} />
            </div>
          </div>
        </>
      )}
    </FormDialog>
  );
}

export function AccepterEnseignementButton({ demandeId }: { demandeId: number }) {
  return (
    <ActionButton action={accepterDemandeEnseignement.bind(null, demandeId)} size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
      <Check /> Accepter
    </ActionButton>
  );
}

export function RefuserEnseignementDialog({ demandeId, enseignant }: { demandeId: number; enseignant: string }) {
  return (
    <FormDialog
      trigger={<Button size="sm" variant="destructive"><X /> Refuser</Button>}
      title="Refuser la demande d'enseignement"
      description={`${enseignant}. Le motif de refus est obligatoire.`}
      action={refuserDemandeEnseignement.bind(null, demandeId)}
      submitLabel="Confirmer le refus"
    >
      {(state) => (
        <div className="space-y-2">
          <Label htmlFor="motif">Motif du refus</Label>
          <Textarea id="motif" name="motif" rows={3} defaultValue={state.fields?.motif} placeholder="Ex. profil ne correspondant pas aux matières du centre" />
          <FieldError messages={state.errors?.motif} />
        </div>
      )}
    </FormDialog>
  );
}
