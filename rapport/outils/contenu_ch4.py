# Contenu du chapitre 4 : Réalisation.
# Blocs : ("h2", texte) ("h3", texte) ("p", texte avec **gras**) ("liste", [éléments])
#         ("table", largeurs, entête, lignes) ("fig", fichier, légende, largeur_pouces)
# {fig:fichier} est remplacé par le numéro de la figure (ex. 4.3).

TITRE = "Réalisation"

BLOCS = [
    ("h2", "Introduction"),
    ("p", "Ce dernier chapitre présente la réalisation du logiciel. Nous décrivons d'abord l'environnement de développement et l'architecture retenue, puis le passage du diagramme de classes à la base de données. Ensuite, nous présentons les principales interfaces de l'application avec des captures d'écran. Enfin, nous montrons comment les règles de gestion sont contrôlées et comment l'application a été testée."),

    ("h2", "4.1  Environnement de développement"),
    ("p", "Au moment de la réalisation, nous avons choisi de développer une application web plutôt qu'une application de bureau. L'administration peut ainsi utiliser le logiciel depuis n'importe quel poste avec un simple navigateur, sans installation. Le tableau suivant présente les outils utilisés."),
    ("table", [2100, 2600, 4938], ["Besoin", "Outil", "Rôle"], [
        ["Langage", "TypeScript", "Un seul langage pour l'interface et le serveur, avec vérification des types."],
        ["Framework web", "Next.js 15 (App Router)", "Pages de l'application, lecture des données (Server Components) et enregistrement (Server Actions)."],
        ["Base de données", "PostgreSQL 16", "Stockage centralisé des données, lancé avec Docker Compose."],
        ["Accès aux données", "Prisma ORM", "Schéma des tables, migrations et requêtes typées."],
        ["Interface", "Tailwind CSS, shadcn/ui", "Tableaux, formulaires, boîtes de dialogue, onglets et notifications."],
        ["Validation", "zod", "Contrôle des données saisies, côté serveur."],
        ["Sécurité", "bcryptjs, jose", "Hachage des mots de passe et jeton de session (JWT)."],
        ["Tests", "Playwright", "Tests automatiques de bout en bout dans un navigateur."],
        ["Conception", "UML", "Diagrammes des chapitres 2 et 3."],
    ]),

    ("h2", "4.2  Architecture de l'application"),
    ("p", "L'application suit une architecture en trois niveaux : le navigateur, le serveur Next.js et la base de données PostgreSQL. L'interface et le serveur se trouvent dans le même projet : il n'y a pas de serveur d'API séparé. La figure {fig:00-architecture} résume cette organisation."),
    ("fig", "00-architecture.png", "Architecture de l'application", 6.6),
    ("liste", [
        "**Lecture : **les pages sont des Server Components qui lisent la base avec Prisma, puis envoient la page prête au navigateur.",
        "**Écriture : **chaque formulaire appelle une Server Action. Elle vérifie la session, valide les données avec zod, contrôle les règles de gestion, puis enregistre dans la base.",
        "**Retour à l'utilisateur : **chaque action renvoie un message affiché dans une notification : vert en cas de succès, rouge en cas d'erreur.",
        "**Organisation du code : **un dossier par module (formations, matières, étudiants, inscriptions, enseignants, emploi du temps, absences, paie, paramètres).",
    ]),

    ("h2", "4.3  Du diagramme de classes à la base de données"),
    ("p", "Le schéma de la base de données est écrit avec Prisma à partir du diagramme de classes du chapitre 3. Chaque classe devient une table. Prisma ne gère pas l'héritage : nous avons donc fait les adaptations suivantes."),
    ("table", [3000, 6638], ["Élément du diagramme", "Traduction dans la base"], [
        ["Personne (abstraite)", "Ses attributs (nom, prénom, CIN, adresse, téléphone) sont répétés dans les tables Etudiant et Enseignant."],
        ["Absence (abstraite)", "Deux tables, AbsenceEtudiant et AbsenceEnseignant, liées à Seance."],
        ["Module – Matiere (plusieurs à plusieurs)", "Table de liaison ModuleMatiere, avec une contrainte d'unicité (moduleId, matiereId)."],
        ["État d'une demande", "Type énuméré EtatDemande : EN_ATTENTE, ACCEPTEE, REFUSEE."],
        ["Taux horaire du centre", "Table Parametre à une seule ligne : nom du centre et taux horaire (15 DT)."],
        ["Compositions", "Suppression en cascade : supprimer une formation supprime ses semaines et ses modules."],
    ]),
    ("p", "Au total, la base contient 17 tables. Certaines règles de gestion sont aussi garanties par des contraintes d'unicité dans la base. Par exemple, une séance est unique pour le triplet (formation, matière, date)."),

    ("h2", "4.4  Sécurité"),
    ("liste", [
        "**Authentification : **le mot de passe de l'administrateur est stocké haché avec bcrypt, jamais en clair.",
        "**Session : **après la connexion, un jeton JWT signé est placé dans un cookie httpOnly nommé « session », valable 8 heures.",
        "**Contrôle d'accès : **un middleware vérifie le jeton avant chaque page. Sans session valide, l'utilisateur est renvoyé vers la page de connexion. Chaque Server Action vérifie aussi la session.",
        "**Validation : **toutes les données sont validées sur le serveur, même quand le formulaire les contrôle déjà.",
        "**Fichiers : **les CV déposés en PDF sont stockés hors du dossier public et ne sont téléchargeables qu'après connexion.",
    ]),
    ("p", "Dans cette version, seul le rôle Administrateur est réalisé. Les demandes d'inscription et d'enseignement sont saisies par l'administration à partir des dossiers déposés par les étudiants et les enseignants."),

    ("h2", "4.5  Présentation des interfaces"),
    ("p", "Toutes les pages ont la même organisation : un menu latéral bleu marine à gauche, une barre supérieure avec le titre de la page, le nom de l'administrateur et le bouton Déconnexion, puis le contenu. Les pages de liste contiennent un titre, un champ de recherche, un bouton « Ajouter » et un tableau avec les actions de modification et de suppression. Les captures suivantes ont été prises avec les données de démonstration."),

    ("h3", "4.5.1  Authentification"),
    ("p", "La page de connexion est la seule page accessible sans session. L'administrateur saisit son identifiant et son mot de passe."),
    ("fig", "01-connexion.png", "Page de connexion", 6.3),
    ("p", "En cas d'erreur, un message s'affiche sous le formulaire et dans une notification. L'identifiant saisi est conservé."),
    ("fig", "02-connexion-erreur.png", "Message d'erreur de connexion", 6.3),

    ("h3", "4.5.2  Tableau de bord"),
    ("p", "Après la connexion, le tableau de bord donne une vue rapide du centre : nombre d'étudiants inscrits, d'enseignants validés, de formations et de demandes en attente. Il affiche aussi les dernières demandes d'inscription et les séances du jour."),
    ("fig", "03-tableau-de-bord.png", "Tableau de bord", 6.3),

    ("h3", "4.5.3  Gestion des formations"),
    ("p", "La liste des formations affiche le code, le libellé, l'année, la date de début, la durée en semaines et le nombre d'étudiants inscrits."),
    ("fig", "04-formations.png", "Liste des formations", 6.3),
    ("p", "L'ajout et la modification se font dans une boîte de dialogue. À la création, la période de la formation est découpée automatiquement en semaines (règle R5)."),
    ("fig", "05-formation-ajout.png", "Ajout d'une formation", 3.9),
    ("p", "La page de détail d'une formation contient quatre onglets : Informations, Semaines, Modules et Étudiants. L'onglet Semaines affiche les semaines générées, et la semaine en cours est mise en évidence. Si la date de début ou la durée change, les semaines sont régénérées, mais seulement si aucune séance n'est encore planifiée."),
    ("fig", "06-formation-semaines.png", "Semaines générées pour la formation TSIG", 6.3),
    ("p", "L'onglet Modules permet d'ajouter, renommer et supprimer les modules, et d'y ajouter des matières existantes. Une matière peut appartenir à plusieurs formations (règle R7) : un badge « aussi en … » l'indique."),
    ("fig", "07-formation-modules.png", "Modules et matières de la formation TSIG", 6.3),

    ("h3", "4.5.4  Gestion des matières"),
    ("p", "La liste des matières affiche le nombre d'heures, l'enseignant (ou un badge « Non affecté »), les formations où la matière est enseignée et le nombre de leçons. Une matière n'a qu'un seul enseignant (règle R6), choisi parmi les enseignants dont la demande est acceptée."),
    ("fig", "08-matieres.png", "Liste des matières", 6.3),
    ("p", "La page d'une matière présente ses leçons. L'administrateur peut ajouter, modifier, supprimer et réordonner les leçons ; la numérotation reste continue."),
    ("fig", "09-matiere-lecons.png", "Leçons de la matière Tableur (Excel)", 6.3),

    ("h3", "4.5.5  Gestion des étudiants"),
    ("p", "La liste des étudiants permet de rechercher par nom, matricule ou CIN. La colonne Formation affiche la formation dans laquelle l'étudiant est accepté."),
    ("fig", "10-etudiants.png", "Liste des étudiants", 6.3),
    ("p", "Le formulaire d'ajout est une page complète, organisée en trois parties : Identité, Coordonnées et Situation. Le matricule est proposé automatiquement (par exemple ETU-2026-0026) et reste modifiable ; il doit être unique (règle R1). Le CIN et le numéro de téléphone doivent contenir 8 chiffres."),
    ("fig", "11-etudiant-ajout.png", "Formulaire d'ajout d'un étudiant", 5.6),
    ("p", "La fiche de l'étudiant regroupe toutes ses informations, le nombre de ses absences et ses demandes d'inscription."),
    ("fig", "12-etudiant-fiche.png", "Fiche d'un étudiant", 6.3),

    ("h3", "4.5.6  Traitement des demandes d'inscription"),
    ("p", "La page des demandes d'inscription contient trois onglets : En attente, Acceptées et Refusées. Pour aider la décision, le niveau d'étude de l'étudiant est affiché à côté du niveau requis par la formation. Une icône rouge signale un niveau insuffisant."),
    ("fig", "13-inscriptions-attente.png", "Demandes d'inscription en attente", 6.3),
    ("p", "Le bouton Accepter fait passer la demande à l'état ACCEPTEE. Le bouton Refuser ouvre une boîte de dialogue où le motif est obligatoire : dossier incomplet, niveau insuffisant ou autre, avec une précision (règle R2). Un étudiant ne peut être accepté que dans une seule formation par année."),
    ("fig", "14-inscription-refus.png", "Refus d'une demande d'inscription avec motif", 3.9),

    ("h3", "4.5.7  Gestion des enseignants"),
    ("p", "La liste des enseignants indique la spécialité, le nombre de matières et l'état de la dernière demande d'enseignement."),
    ("fig", "15-enseignants.png", "Liste des enseignants", 6.3),
    ("p", "Une demande d'enseignement contient un résumé du CV, le CV en PDF (facultatif) et le nombre d'heures proposé (règle R8). Les demandes sont classées en trois onglets, comme les inscriptions."),
    ("fig", "16-demandes-enseignement.png", "Demandes d'enseignement", 6.3),
    ("p", "Comme pour les inscriptions, le refus d'une demande d'enseignement exige un motif."),
    ("fig", "17-enseignement-refus.png", "Refus d'une demande d'enseignement", 3.9),
    ("p", "La fiche d'un enseignant affiche ses demandes, ses matières et ses paies. Après l'acceptation de sa demande, l'administrateur peut lui affecter une matière qui n'a pas encore de formateur (règle R6)."),
    ("fig", "18-enseignant-fiche.png", "Fiche d'un enseignant", 6.3),

    ("h3", "4.5.8  Emploi du temps et séances"),
    ("p", "L'emploi du temps est affiché par formation et par semaine, avec quatre créneaux d'une heure et demie par jour, du lundi au samedi. Chaque case indique la matière, l'enseignant et la salle. Des icônes signalent un journal de classe rempli ou un enseignant absent. Le bouton Imprimer produit une version imprimable."),
    ("fig", "19-emploi-du-temps.png", "Emploi du temps hebdomadaire de la formation TSIG", 6.3),
    ("p", "Un clic sur une case vide ouvre la planification d'une séance. Seules les matières de la formation sont proposées, avec leur enseignant."),
    ("fig", "20-seance-planification.png", "Planification d'une séance", 3.9),
    ("p", "Le système contrôle les règles dès la planification. Une matière déjà placée le même jour est désactivée dans la liste (règle R6 : une matière une seule fois par jour pour une formation)."),
    ("fig", "21-regle-r6b.png", "Contrôle de la règle R6 lors de la planification", 6.3),
    ("p", "Le serveur refuse aussi une séance si l'enseignant ou la salle est déjà occupé sur le même créneau, ou si la date est en dehors de la période de la formation."),
    ("fig", "22-conflit-enseignant.png", "Refus d'une séance : enseignant déjà occupé", 6.3),
    ("p", "La page d'une séance passée permet de faire l'appel, de remplir le journal de classe (leçon traitée, contenu, observation) et d'indiquer si l'enseignant était absent. Une absence justifiée demande un motif."),
    ("fig", "23-seance-appel-journal.png", "Appel, journal de classe et présence de l'enseignant", 6.3),

    ("h3", "4.5.9  Suivi des absences"),
    ("p", "La page des absences liste les absences des étudiants et des enseignants, avec un filtre par formation et une recherche. Une absence peut être justifiée après coup, avec un motif."),
    ("fig", "24-absences.png", "Liste des absences des étudiants", 6.3),
    ("p", "L'onglet Totaux par étudiant calcule, pour chaque étudiant, le nombre d'absences justifiées et non justifiées ainsi que les heures manquées."),
    ("fig", "25-absences-totaux.png", "Totaux des absences par étudiant", 6.3),

    ("h3", "4.5.10  Paie des enseignants"),
    ("p", "L'administrateur choisit le mois et l'année, puis clique sur « Calculer la paie ». Pour chaque enseignant validé, le système additionne les heures des séances assurées dans le mois et les multiplie par le taux horaire du centre (règle R9). Les séances où l'enseignant était absent ne sont pas comptées."),
    ("fig", "26-paie.png", "Paie des enseignants pour octobre 2026", 6.3),
    ("p", "La fiche de paie détaille les séances du mois ; les séances d'absence sont marquées « non payée ». Elle peut être imprimée ou enregistrée en PDF depuis le navigateur."),
    ("fig", "27-fiche-paie.png", "Fiche de paie d'un enseignant", 4.6),

    ("h3", "4.5.11  Paramètres"),
    ("p", "La page Paramètres permet de modifier le nom du centre et le taux horaire utilisé pour la paie, ainsi que le mot de passe de l'administrateur."),
    ("fig", "28-parametres.png", "Page des paramètres", 6.3),

    ("h2", "4.6  Contrôle des règles de gestion"),
    ("p", "Le tableau suivant indique comment chaque règle du chapitre 2 est appliquée dans l'application. Les contrôles sont faits dans les Server Actions, côté serveur."),
    ("table", [1200, 8438], ["Règle", "Réalisation dans l'application"], [
        ["R1", "Matricule unique, proposé automatiquement (ETU-année-numéro) ; contrainte d'unicité dans la base."],
        ["R2", "Demande créée à l'état EN_ATTENTE ; refus impossible sans motif ; doublon (même étudiant, même formation) refusé ; une seule formation acceptée par année."],
        ["R3", "Code de formation limité à TSIG, ATBIG et CAPI ; une seule formation par code et par année."],
        ["R4", "Formation, modules, matières et leçons liés entre eux, avec suppression en cascade."],
        ["R5", "Semaines générées à la création de la formation ; régénérées si la période change et qu'aucune séance n'existe."],
        ["R6", "Un seul enseignant par matière, choisi parmi les enseignants validés ; une matière au plus une fois par jour et par formation (contrainte d'unicité formation, matière, date)."],
        ["R7", "Table de liaison ModuleMatiere : une même matière peut être ajoutée à plusieurs formations."],
        ["R8", "Demande d'enseignement avec CV et nombre d'heures ; une seule demande active par enseignant."],
        ["R9", "Paie = heures assurées dans le mois × taux horaire ; séances avec absence de l'enseignant exclues."],
    ]),
    ("p", "D'autres contrôles ont été ajoutés pour garder des données cohérentes. Un enseignant ou une salle ne peut pas avoir deux séances sur le même créneau. Un élément encore utilisé ne peut pas être supprimé, par exemple une formation qui a des étudiants inscrits."),

    ("h2", "4.7  Tests et validation"),
    ("p", "Pour vérifier l'application, nous avons écrit des tests automatiques de bout en bout avec Playwright. Chaque test ouvre un vrai navigateur, se connecte, remplit les formulaires, puis vérifie l'affichage, les notifications et le contenu de la base. Environ 180 vérifications ont été exécutées sur les données de démonstration."),
    ("table", [2600, 7038], ["Module", "Exemples de scénarios vérifiés"], [
        ["Authentification", "Redirection vers la connexion sans session, mauvais mot de passe, déconnexion, changement du mot de passe."],
        ["Formations et matières", "Génération des semaines, refus de modifier la durée quand des séances existent, matière partagée entre formations, ordre des leçons."],
        ["Étudiants et inscriptions", "Validation du CIN et du téléphone, doublons refusés, acceptation, refus avec motif, une formation par année."],
        ["Enseignants", "Demande avec CV en PDF, refus d'un faux PDF, acceptation, affectation d'une matière sans formateur."],
        ["Emploi du temps", "Règle R6, conflits d'enseignant et de salle, appel, journal de classe, absence de l'enseignant."],
        ["Paie", "Montants comparés à un calcul indépendant en SQL, séances d'absence non payées, recalcul après correction."],
    ]),
    ("p", "Les données de démonstration (3 formations, 18 matières, 9 enseignants, 25 étudiants et 539 séances) sont créées par un script. Ce script remet la base dans un état connu avant chaque série de tests. Les tests ont aussi permis de corriger des défauts, par exemple des formulaires qui se vidaient après une erreur de saisie."),

    ("h2", "Conclusion"),
    ("p", "Dans ce chapitre, nous avons présenté l'environnement de développement, l'architecture de l'application et le passage du diagramme de classes à la base de données. Les captures d'écran montrent les principales fonctionnalités : gestion des formations, des matières, des étudiants et des enseignants, traitement des demandes, emploi du temps, absences et paie. Les règles de gestion R1 à R9 sont contrôlées par le serveur et ont été vérifiées par des tests automatiques."),
    ("p", "Comme perspectives, l'application pourrait offrir un espace personnel aux étudiants et aux enseignants pour déposer eux-mêmes leurs demandes et consulter leur emploi du temps. Elle pourrait aussi envoyer des notifications par e-mail et exporter les états au format Excel."),
]

# Corrections des chapitres 1 à 3 (texte exact d'un <w:t>, remplacement)
CORRECTIONS = [
    (">SQL Server<", ">PostgreSQL 16 avec l'ORM Prisma<"),
    (">Visual Basic<", ">Next.js 15 (React, TypeScript) : application web<"),
    (">TDBGrid (grilles de données)<", ">Tableaux de données (Tailwind CSS, shadcn/ui)<"),
    (">ActiveX Reports<", ">Pages imprimables (impression ou PDF depuis le navigateur)<"),
    ("interface simple, avec des grilles de données (TDBGrid) faciles à lire.", "interface web simple, avec des tableaux de données faciles à lire et une recherche."),
    ("données centralisées dans SQL Server, avec sauvegarde possible.", "données centralisées dans une base PostgreSQL, avec sauvegarde possible."),
    ("le formulaire Visual Basic avec lequel l'acteur dialogue (par exemple frmInscription).", "la page web avec laquelle l'acteur dialogue, notée frm… dans les diagrammes (par exemple frmInscription pour la page des inscriptions)."),
    ("SQL Server, qui enregistre et lit les données.", "le SGBD qui enregistre et lit les données (PostgreSQL dans la réalisation ; la ligne de vie est notée « SQL Server » dans les diagrammes)."),
    ("Paie, Seance, ActiveX Reports", "Paie, Seance, fiche de paie imprimable"),
    ("les fiches de paie sont générées avec ActiveX Reports.", "les fiches de paie sont des pages imprimables de l'application."),
    ("la structure de la base de données SQL Server et le comportement des formulaires Visual Basic.", "la structure de la base de données PostgreSQL et le comportement des pages de l'application web."),
]
