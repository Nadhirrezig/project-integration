"""Fusionne le rapport (chapitres 1-3) avec le chapitre 4 et régénère la table des matières.

Usage : python3 -I construire.py <dossier_docx_décompressé_original> <dossier_captures> <sortie.docx> [pages.json]
"""
import json
import os
import re
import shutil
import sys
import zipfile
from html import escape

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from contenu_ch4 import BLOCS, CORRECTIONS, TITRE  # noqa: E402

SRC, CAPTURES, SORTIE = sys.argv[1], sys.argv[2], sys.argv[3]
PAGES = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}

TRAVAIL = SORTIE + ".d"
shutil.rmtree(TRAVAIL, ignore_errors=True)
shutil.copytree(SRC, TRAVAIL)
W = os.path.join(TRAVAIL, "word")

doc = open(os.path.join(W, "document.xml"), encoding="utf-8").read()

# ───────── 1. Corrections des chapitres 1 à 3 ─────────
for avant, apres in CORRECTIONS:
    n = doc.count(avant)
    if n != 1:
        sys.exit(f"Correction introuvable ou ambiguë ({n}) : {avant!r}")
    doc = doc.replace(avant, apres.replace("'", "'"))

# ───────── 2. Gabarits XML (copiés du document d'origine) ─────────
BORD = '<w:tcBorders><w:top w:val="single" w:color="CBD5E1" w:sz="4"/><w:left w:val="single" w:color="CBD5E1" w:sz="4"/><w:bottom w:val="single" w:color="CBD5E1" w:sz="4"/><w:right w:val="single" w:color="CBD5E1" w:sz="4"/></w:tcBorders>'
MARGES = '<w:tcMar><w:top w:type="dxa" w:w="70"/><w:left w:type="dxa" w:w="120"/><w:bottom w:type="dxa" w:w="70"/><w:right w:type="dxa" w:w="120"/></w:tcMar><w:vAlign w:val="center"/>'


def t(texte):
    return f'<w:t xml:space="preserve">{escape(texte, quote=False)}</w:t>'


def runs(texte, rpr=""):
    """Texte avec **gras** → suite de <w:r>."""
    out = []
    for i, morceau in enumerate(re.split(r"\*\*(.+?)\*\*", texte)):
        if not morceau:
            continue
        gras = "<w:b/><w:bCs/>" if i % 2 else ""
        props = gras + rpr
        out.append(f'<w:r>{f"<w:rPr>{props}</w:rPr>" if props else ""}{t(morceau)}</w:r>')
    return "".join(out)


def para(texte):
    return f'<w:p><w:pPr><w:spacing w:after="120" w:line="276"/><w:jc w:val="both"/></w:pPr>{runs(texte)}</w:p>'


def titre(niveau, texte):
    return f'<w:p><w:pPr><w:pStyle w:val="Heading{niveau}"/><w:keepNext/></w:pPr><w:r>{t(texte)}</w:r></w:p>'


def puce(texte):
    return ('<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>'
            f'<w:spacing w:after="60" w:line="276"/><w:jc w:val="both"/></w:pPr>{runs(texte)}</w:p>')


def cellule(largeur, texte, entete=False, premiere=False):
    if entete:
        shd, rpr = '<w:shd w:fill="1F3A5F" w:color="auto" w:val="clear"/>', '<w:b/><w:bCs/><w:color w:val="FFFFFF"/><w:sz w:val="21"/><w:szCs w:val="21"/>'
    elif premiere:
        shd, rpr = '<w:shd w:fill="EEF2F7" w:color="auto" w:val="clear"/>', '<w:b/><w:bCs/><w:sz w:val="21"/><w:szCs w:val="21"/>'
    else:
        shd, rpr = "", '<w:b w:val="false"/><w:bCs w:val="false"/><w:sz w:val="21"/><w:szCs w:val="21"/>'
    return (f'<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="{largeur}"/>{BORD}{shd}{MARGES}</w:tcPr>'
            f'<w:p><w:pPr><w:spacing w:after="0" w:line="252"/></w:pPr><w:r><w:rPr>{rpr}</w:rPr>{t(texte)}</w:r></w:p></w:tc>')


def tableau(largeurs, entete, lignes):
    assert sum(largeurs) == 9638, largeurs
    grille = "".join(f'<w:gridCol w:w="{l}"/>' for l in largeurs)
    xml = ('<w:tbl><w:tblPr><w:tblW w:type="dxa" w:w="9638"/><w:tblBorders><w:top w:val="single" w:color="auto" w:sz="4"/>'
           '<w:left w:val="single" w:color="auto" w:sz="4"/><w:bottom w:val="single" w:color="auto" w:sz="4"/>'
           '<w:right w:val="single" w:color="auto" w:sz="4"/><w:insideH w:val="single" w:color="auto" w:sz="4"/>'
           f'<w:insideV w:val="single" w:color="auto" w:sz="4"/></w:tblBorders></w:tblPr><w:tblGrid>{grille}</w:tblGrid>')
    xml += '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + "".join(cellule(l, c, entete=True) for l, c in zip(largeurs, entete)) + "</w:tr>"
    for ligne in lignes:
        xml += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + "".join(cellule(l, c, premiere=(i == 0)) for i, (l, c) in enumerate(zip(largeurs, ligne))) + "</w:tr>"
    # paragraphe d'espacement après le tableau
    return xml + '</w:tbl><w:p><w:pPr><w:spacing w:after="60"/></w:pPr></w:p>'


# ───────── 3. Images ─────────
rels = open(os.path.join(W, "_rels", "document.xml.rels"), encoding="utf-8").read()
prochain_rid = max(int(x) for x in re.findall(r'Id="rId(\d+)"', rels)) + 1
prochain_docpr = max(int(x) for x in re.findall(r'<wp:docPr id="(\d+)"', doc)) + 1
nouvelles_rels = []
EMU = 914400
HAUTEUR_MAX = 7.9  # pouces


def figure(fichier, legende, largeur, numero):
    global prochain_rid, prochain_docpr
    src = os.path.join(CAPTURES, fichier)
    img = Image.open(src)
    # Réduction raisonnable de la résolution (≈ 220 ppp à la taille affichée)
    cible = int(largeur * 220)
    if img.width > cible:
        img = img.resize((cible, round(img.height * cible / img.width)), Image.LANCZOS)
    nom = f"ch4_{os.path.splitext(fichier)[0]}.png"
    img.save(os.path.join(W, "media", nom), optimize=True)
    l, h = largeur, largeur * img.height / img.width
    if h > HAUTEUR_MAX:
        l, h = l * HAUTEUR_MAX / h, HAUTEUR_MAX
    cx, cy = int(l * EMU), int(h * EMU)
    rid = f"rId{prochain_rid}"
    prochain_rid += 1
    nouvelles_rels.append(f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/{nom}"/>')
    did = prochain_docpr
    prochain_docpr += 1
    desc = escape(legende, quote=True)
    dessin = (f'<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/>'
              f'<wp:effectExtent t="0" r="0" b="0" l="0"/><wp:docPr id="{did}" name="{nom}" descr="{desc}" title="{desc}"/>'
              '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>'
              '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
              '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="" descr=""/>'
              '<pic:cNvPicPr><a:picLocks noChangeAspect="1" noChangeArrowheads="1"/></pic:cNvPicPr></pic:nvPicPr>'
              f'<pic:blipFill><a:blip r:embed="{rid}" cstate="none"/><a:srcRect/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
              f'<pic:spPr bwMode="auto"><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'
              '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln></pic:spPr></pic:pic>'
              '</a:graphicData></a:graphic></wp:inline></w:drawing>')
    return (f'<w:p><w:pPr><w:keepNext/><w:spacing w:after="80" w:before="120"/><w:jc w:val="center"/></w:pPr><w:r>{dessin}</w:r></w:p>'
            '<w:p><w:pPr><w:spacing w:after="160"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:i/><w:iCs/><w:color w:val="6B7280"/>'
            f'<w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr>{t(f"Figure {numero} : {legende}")}</w:r></w:p>')


# Numérotation des figures
numeros = {}
for b in BLOCS:
    if b[0] == "fig":
        numeros[os.path.splitext(b[1])[0]] = f"4.{len(numeros) + 1}"


def refs(texte):
    return re.sub(r"\{fig:([^}]+)\}", lambda m: numeros[m.group(1)], texte)


ch4 = [
    '<w:p><w:pPr><w:spacing w:after="40" w:before="0"/></w:pPr><w:r><w:rPr><w:b/><w:bCs/><w:color w:val="6B7280"/>'
    '<w:spacing w:val="60"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr><w:t xml:space="preserve">CHAPITRE 4</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pBdr><w:bottom w:val="single" w:color="1F3A5F" w:sz="12" w:space="6"/></w:pBdr>'
    f'<w:spacing w:after="240"/></w:pPr><w:r>{t(TITRE)}</w:r></w:p>',
]
for b in BLOCS:
    if b[0] == "h2":
        ch4.append(titre(2, b[1]))
    elif b[0] == "h3":
        ch4.append(titre(3, b[1]))
    elif b[0] == "p":
        ch4.append(para(refs(b[1])))
    elif b[0] == "liste":
        ch4.extend(puce(refs(x)) for x in b[1])
    elif b[0] == "table":
        ch4.append(tableau(b[1], b[2], b[3]))
    elif b[0] == "fig":
        ch4.append(figure(b[1], b[2], b[3], numeros[os.path.splitext(b[1])[0]]))

# ───────── 4. Nouvelle section pour le chapitre 4 (en-tête et pied de page propres) ─────────
fin = doc.rindex("<w:sectPr>")
sect_ch3 = doc[fin:doc.index("</w:sectPr>", fin) + len("</w:sectPr>")]
rid_h, rid_f = f"rId{prochain_rid}", f"rId{prochain_rid + 1}"
prochain_rid += 2
sect_ch4 = re.sub(r'(<w:headerReference w:type="default" r:id=")rId\d+', rf"\g<1>{rid_h}", sect_ch3)
sect_ch4 = re.sub(r'(<w:footerReference w:type="default" r:id=")rId\d+', rf"\g<1>{rid_f}", sect_ch4)
doc = doc[:fin] + f"<w:p><w:pPr>{sect_ch3}</w:pPr></w:p>" + "".join(ch4) + sect_ch4 + doc[fin + len(sect_ch3):]

shutil.copy(os.path.join(W, "header4.xml"), os.path.join(W, "header5.xml"))
pied = open(os.path.join(W, "footer4.xml"), encoding="utf-8").read()
assert pied.count("Chapitre 3") == 1
open(os.path.join(W, "footer5.xml"), "w", encoding="utf-8").write(pied.replace("Chapitre 3", "Chapitre 4"))
nouvelles_rels += [
    f'<Relationship Id="{rid_h}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header5.xml"/>',
    f'<Relationship Id="{rid_f}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer5.xml"/>',
]
open(os.path.join(W, "_rels", "document.xml.rels"), "w", encoding="utf-8").write(rels.replace("</Relationships>", "".join(nouvelles_rels) + "</Relationships>"))

ct_path = os.path.join(TRAVAIL, "[Content_Types].xml")
ct = open(ct_path, encoding="utf-8").read()
for nom, typ in [("header5", "header"), ("footer5", "footer")]:
    ct = ct.replace("</Types>", f'<Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.{typ}+xml" PartName="/word/{nom}.xml"/></Types>')
open(ct_path, "w", encoding="utf-8").write(ct)

# ───────── 5. Table des matières (reconstruite depuis les titres) ─────────
corps_debut = doc.index("CHAPITRE 1</w:t>")
titres = []  # (niveau, texte)
chapitre = 0
for m in re.finditer(r'<w:p>(?:(?!</w:p>).)*?<w:pStyle w:val="Heading([123])"/>(?:(?!</w:p>).)*?</w:p>', doc[corps_debut:]):
    niveau = int(m.group(1))
    texte = "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", m.group(0)))
    if niveau == 1:
        chapitre += 1
        texte = f"Chapitre {chapitre} : {texte}"
    titres.append((niveau, texte))
json.dump(titres, open(SORTIE + ".titres.json", "w"), ensure_ascii=False)


def entree_toc(i, niveau, texte):
    page = str(PAGES.get(str(i), 0))
    if niveau == 1:
        return ('<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9638" w:leader="dot"/></w:tabs><w:spacing w:after="60" w:before="220"/><w:ind w:left="0"/></w:pPr>'
                f'<w:r><w:rPr><w:b/><w:bCs/><w:color w:val="1F3A5F"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>{t(texte)}</w:r>'
                f'<w:r><w:rPr><w:b/><w:bCs/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:tab/>{t(page)}</w:r></w:p>')
    retrait = 340 if niveau == 2 else 760
    return (f'<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9638" w:leader="dot"/></w:tabs><w:spacing w:after="20" w:before="40"/><w:ind w:left="{retrait}"/></w:pPr>'
            f'<w:r><w:rPr><w:b w:val="false"/><w:bCs w:val="false"/><w:color w:val="1F2937"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr>{t(texte)}</w:r>'
            f'<w:r><w:rPr><w:b w:val="false"/><w:bCs w:val="false"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr><w:tab/>{t(page)}</w:r></w:p>')


debut_toc = doc.index("</w:p>", doc.index(">Table des matières</w:t>")) + len("</w:p>")
fin_toc = doc.rindex("<w:p><w:pPr><w:sectPr>", 0, doc.index("CHAPITRE 1</w:t>"))
ancien = doc[debut_toc:fin_toc]
assert ancien.count("<w:tab/>") >= 30 and "Heading" not in ancien, "zone de la table des matières inattendue"
doc = doc[:debut_toc] + "".join(entree_toc(i, n, x) for i, (n, x) in enumerate(titres)) + doc[fin_toc:]

open(os.path.join(W, "document.xml"), "w", encoding="utf-8").write(doc)

# ───────── 6. Archive .docx (sans entrées de dossiers) ─────────
if os.path.exists(SORTIE):
    os.remove(SORTIE)
with zipfile.ZipFile(SORTIE, "w", zipfile.ZIP_DEFLATED) as z:
    for racine, _, fichiers in os.walk(TRAVAIL):
        for f in fichiers:
            chemin = os.path.join(racine, f)
            arc = os.path.relpath(chemin, TRAVAIL)
            z.write(chemin, arc, compress_type=zipfile.ZIP_STORED if arc == "mimetype" else zipfile.ZIP_DEFLATED)
print(f"OK : {len(numeros)} figures, {len(titres)} titres → {SORTIE}")
