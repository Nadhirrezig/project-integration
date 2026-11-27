"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/field-error";
import { useFormAction } from "@/hooks/use-form-action";
import { enregistrerAbsenceEnseignant, enregistrerAppel, enregistrerJournal } from "@/lib/actions/seances";

const caseACocher = "size-4 accent-[#1e3a5f]";

export function JournalForm({
  seanceId, lecons, journal,
}: {
  seanceId: number;
  lecons: { id: number; titre: string; ordre: number }[];
  journal: { leconId: number | null; contenu: string; observation: string } | null;
}) {
  const [state, onSubmit, pending] = useFormAction(enregistrerJournal.bind(null, seanceId));
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="leconId">Leçon traitée</Label>
        <Select name="leconId" defaultValue={state.fields?.leconId || (journal?.leconId ? String(journal.leconId) : "aucune")}>
          <SelectTrigger id="leconId" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="aucune">— Aucune leçon précise —</SelectItem>
            {lecons.map((l) => (
              <SelectItem key={l.id} value={String(l.id)}>{l.ordre}. {l.titre}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="contenu">Contenu traité</Label>
        <Textarea id="contenu" name="contenu" rows={3} defaultValue={state.fields?.contenu ?? journal?.contenu} />
        <FieldError messages={state.errors?.contenu} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="observation">Observation</Label>
        <Textarea id="observation" name="observation" rows={2} defaultValue={state.fields?.observation ?? journal?.observation} />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le journal"}</Button>
    </form>
  );
}

type Ligne = { id: number; matricule: string; nom: string; absent: boolean; justifiee: boolean; motif: string };

export function AppelForm({ seanceId, etudiants }: { seanceId: number; etudiants: Ligne[] }) {
  const [lignes, setLignes] = useState(etudiants);
  const [, onSubmit, pending] = useFormAction(enregistrerAppel.bind(null, seanceId));
  const maj = (id: number, champ: Partial<Ligne>) => setLignes((l) => l.map((x) => (x.id === id ? { ...x, ...champ } : x)));
  const nbAbsents = lignes.filter((l) => l.absent).length;

  if (etudiants.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Aucun étudiant inscrit dans cette formation.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16 text-center">Absent</TableHead>
            <TableHead>Étudiant</TableHead>
            <TableHead className="w-24 text-center">Justifiée</TableHead>
            <TableHead>Motif</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lignes.map((e) => (
            <TableRow key={e.id} className={e.absent ? "bg-red-50/60" : undefined}>
              <TableCell className="text-center">
                <input
                  type="checkbox" name={`absent_${e.id}`} checked={e.absent} className={caseACocher}
                  aria-label={`${e.nom} absent`}
                  onChange={(ev) => maj(e.id, { absent: ev.target.checked, ...(ev.target.checked ? {} : { justifiee: false, motif: "" }) })}
                />
              </TableCell>
              <TableCell>
                <span className="font-medium">{e.nom}</span>
                <span className="ml-2 font-mono text-xs text-muted-foreground">{e.matricule}</span>
              </TableCell>
              <TableCell className="text-center">
                <input
                  type="checkbox" name={`justifiee_${e.id}`} checked={e.justifiee} disabled={!e.absent} className={caseACocher}
                  aria-label={`Absence de ${e.nom} justifiée`}
                  onChange={(ev) => maj(e.id, { justifiee: ev.target.checked })}
                />
              </TableCell>
              <TableCell>
                <Input
                  name={`motif_${e.id}`} value={e.motif} disabled={!e.absent} placeholder={e.absent ? "Motif (si justifiée)" : ""}
                  aria-label={`Motif de l'absence de ${e.nom}`}
                  onChange={(ev) => maj(e.id, { motif: ev.target.value })} className="h-8"
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          {lignes.length - nbAbsents} présent(s) · {nbAbsents} absent(s)
        </span>
        <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer l'appel"}</Button>
      </div>
    </form>
  );
}

export function AbsenceEnseignantForm({
  seanceId, enseignant, absence,
}: { seanceId: number; enseignant: string; absence: { justifiee: boolean; motif: string | null } | null }) {
  const [absent, setAbsent] = useState(!!absence);
  const [state, onSubmit, pending] = useFormAction(enregistrerAbsenceEnseignant.bind(null, seanceId));
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="absent" checked={absent} onChange={(e) => setAbsent(e.target.checked)} className={caseACocher} />
        {enseignant} était absent(e)
      </label>
      {absent && (
        <div className="space-y-3 rounded-md border border-red-200 bg-red-50/50 p-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="justifiee" defaultChecked={absence?.justifiee} className={caseACocher} /> Absence justifiée
          </label>
          <Input name="motif" defaultValue={state.fields?.motif ?? absence?.motif ?? ""} placeholder="Motif" aria-label="Motif de l'absence de l'enseignant" />
          <p className="text-xs text-muted-foreground">Cette séance ne sera pas comptée dans la paie de l&apos;enseignant (règle R9).</p>
        </div>
      )}
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
    </form>
  );
}
