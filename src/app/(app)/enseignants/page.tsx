import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyRow } from "@/components/empty-row";
import { EtatBadge } from "@/components/etat-badge";
import { ListHeader } from "@/components/list-header";
import { supprimerEnseignant } from "@/lib/actions/enseignants";
import { requireSession } from "@/lib/auth";
import { formatTelephone } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { EnseignantDialog } from "./enseignant-dialog";

export default async function EnseignantsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSession();
  const q = (await searchParams).q?.trim() ?? "";
  const where: Prisma.EnseignantWhereInput = q
    ? {
        OR: [
          { nom: { contains: q, mode: "insensitive" } },
          { prenom: { contains: q, mode: "insensitive" } },
          { cin: { contains: q } },
          { specialite: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const enseignants = await prisma.enseignant.findMany({
    where,
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    include: {
      demandesEnseignement: { orderBy: { dateDemande: "desc" }, take: 1 },
      _count: { select: { matieres: true } },
    },
  });

  return (
    <div>
      <ListHeader
        title="Gestion des enseignants"
        count={enseignants.length}
        searchPlaceholder="Nom, CIN ou spécialité…"
        action={<EnseignantDialog />}
      />
      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Nom et prénom</TableHead>
                <TableHead>CIN</TableHead>
                <TableHead>Spécialité</TableHead>
                <TableHead>Téléphone</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead className="text-center">Matières</TableHead>
                <TableHead>Demande</TableHead>
                <TableHead className="pr-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enseignants.length === 0 ? (
                <EmptyRow colSpan={8} message={q ? "Aucun enseignant ne correspond à la recherche." : "Aucun enseignant enregistré."} />
              ) : (
                enseignants.map((e) => {
                  const demande = e.demandesEnseignement[0];
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="pl-4 font-medium">
                        <Link href={`/enseignants/${e.id}`} className="hover:underline">{e.nom} {e.prenom}</Link>
                      </TableCell>
                      <TableCell>{e.cin}</TableCell>
                      <TableCell>{e.specialite}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatTelephone(e.telephone)}</TableCell>
                      <TableCell className="text-sm">{e.email}</TableCell>
                      <TableCell className="text-center">{e._count.matieres}</TableCell>
                      <TableCell>
                        {demande ? <EtatBadge etat={demande.etat} /> : <Badge variant="outline">Sans demande</Badge>}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon-sm" asChild title="Voir la fiche">
                            <Link href={`/enseignants/${e.id}`}><Eye /><span className="sr-only">Voir la fiche</span></Link>
                          </Button>
                          <EnseignantDialog
                            variant="icon"
                            enseignant={{ id: e.id, nom: e.nom, prenom: e.prenom, cin: e.cin, adresse: e.adresse, telephone: e.telephone, email: e.email, specialite: e.specialite }}
                          />
                          <ConfirmDialog
                            description={`Supprimer l'enseignant ${e.prenom} ${e.nom} ? Impossible s'il a des matières, des séances ou des paies.`}
                            action={supprimerEnseignant.bind(null, e.id)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
