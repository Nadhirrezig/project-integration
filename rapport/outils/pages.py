"""Retrouve la page de chaque titre dans le PDF (recherche séquentielle). Usage : pages.py <pdf> <titres.json> <sortie.json>"""
import json, re, subprocess, sys
pdf, titres, sortie = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
norm = lambda s: re.sub(r"\s+", " ", s.replace("’", "'")).strip()
pages = [[norm(l) for l in subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), "-layout", pdf, "-"], capture_output=True, text=True).stdout.splitlines()] for p in range(1, n + 1)]
# Le corps commence à la page qui contient « CHAPITRE 1 » seul sur une ligne
p = next(i for i, lignes in enumerate(pages) if "CHAPITRE 1" in lignes)
res = {}
for i, (niveau, texte) in enumerate(titres):
    cible = norm(re.sub(r"^Chapitre \d+ : ", "", texte))
    while p < n and cible not in pages[p]:
        p += 1
    if p == n:
        sys.exit(f"Titre introuvable : {texte}")
    res[str(i)] = p + 1
json.dump(res, open(sortie, "w"))
for i, (niveau, texte) in enumerate(titres):
    print("  " * (niveau - 1) + f"{texte} … {res[str(i)]}")
