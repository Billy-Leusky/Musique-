#!/usr/bin/env python3
"""Conversion d'un PDF ou d'une image de partition en MusicXML (.mxl) avec homr et Audiveris.

homr (réseau de neurones) lit les notes et les rythmes, bien mieux qu'Audiveris, surtout sur photo ;
Audiveris, lancé en même temps, apporte ce que homr ignore : nuances, articulations, points d'orgue,
paroles, accords, tempo (enrichir.py). Si homr échoue, le résultat d'Audiveris seul est utilisé.

Améliorations par rapport à un simple appel d'Audiveris :
1. Image : redressée selon l'orientation de l'appareil photo, mise en niveaux de gris, fond blanchi.
2. Si les portées sont trop petites (interligne mesuré par Audiveris sous 16 pixels), la page est
   agrandie (image) ou relue à une résolution plus haute (PDF), puis reconnue une deuxième fois.
3. Les parties coupées en plusieurs morceaux sont recollées (fusion.py).

Usage : convertir.py ENTREE SORTIE.mxl [INSTRUMENT]   (code 2 si aucune portée n'a été reconnue)
INSTRUMENT : piano, sax-alto, sax-tenor, sax-soprano, sax-baryton, clarinette, trompette, cor, flute,
violon, guitare, basse, chant (voir enrichir.INSTRUMENTS) ; il fixe le nom et la transposition.
Variable OMR_MOTEUR : combine (défaut), homr ou audiveris.
"""
import glob, os, re, shutil, subprocess, sys, tempfile, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fusion, enrichir

AUDIVERIS = os.environ.get('OMR_AUDIVERIS', '/opt/audiveris/bin/Audiveris')
HOMR = os.environ.get('OMR_HOMR') or shutil.which('homr') or 'homr'
MAX_PAGES = 20
CIBLE, MINI = 22, 16          # interligne visé et seuil de deuxième passage (pixels)
PDF_DPI = 300                 # résolution de lecture des PDF par défaut d'Audiveris


def audiveris(entree, extra=()):
    out = tempfile.mkdtemp(prefix='omr-')
    p = subprocess.run([AUDIVERIS, '-batch', '-export', '-output', out, *extra, '--', entree],
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=900)
    journal = p.stdout
    mxl = sorted(glob.glob(out + '/**/*.mxl', recursive=True), key=os.path.getsize, reverse=True)
    return out, mxl, journal


def interlignes(journal):
    """Interlignes mesurés (un par page), y compris ceux jugés trop petits."""
    v = [int(x) for x in re.findall(r'too (?:low|high) interline value of (\d+)', journal)]
    v += [int(x) for x in re.findall(r'Scale\{ interline\(\d+,(\d+),\d+\)', journal)]
    return v


def magick(*args):
    exe = shutil.which('magick') or 'convert'
    subprocess.run([exe, *args], check=True, timeout=300)


def preparer_image(entree, dossier, facteur=1.0):
    sortie = os.path.join(dossier, f'page-{int(facteur*100)}.png')
    args = [entree + '[0]', '-auto-orient', '-colorspace', 'Gray', '-background', 'white', '-flatten']
    if facteur > 1.01:
        args += ['-filter', 'Mitchell', '-resize', f'{facteur*100:.0f}%', '-unsharp', '0x1+0.6+0']
    elif facteur < 0.99:
        args += ['-resize', f'{facteur*100:.0f}%']
    mode = os.environ.get('OMR_PRE', 'division')
    if mode == 'niveaux':
        args += ['-level', '8%,88%']
    elif mode == 'division':
        # divise par le fond estimé (flou large) : retire ombres et dégradés de lumière
        args += ['(', '+clone', '-blur', '0x25', ')', '-compose', 'Divide_Src', '-composite', '-level', '5%,95%']
    elif mode == 'division-lisse':
        args += ['-despeckle', '(', '+clone', '-blur', '0x25', ')', '-compose', 'Divide_Src', '-composite', '-level', '5%,95%']
    args += ['-depth', '8', sortie]
    magick(*args)
    return sortie


def est_pdf(chemin):
    with open(chemin, 'rb') as f:
        return f.read(5) == b'%PDF-'


def pages_homr(entree, dossier, pdf):
    """Pages en PNG pour homr (qui fait lui-même son traitement d'image)."""
    if pdf:
        subprocess.run(['pdftoppm', '-r', '300', '-gray', '-png', '-l', str(MAX_PAGES), entree,
                        os.path.join(dossier, 'h')], check=True, timeout=300)
        return sorted(glob.glob(os.path.join(dossier, 'h*.png')))
    sortie = os.path.join(dossier, 'h-1.png')
    magick(entree + '[0]', '-auto-orient', '-background', 'white', '-flatten', '-colorspace', 'Gray', sortie)
    return [sortie]


def homr(entree, pdf, resultat):
    try:
        dossier = tempfile.mkdtemp(prefix='homr-')
        pages = pages_homr(entree, dossier, pdf)
        p = subprocess.run([HOMR, *pages], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=1300)
        xmls = [os.path.splitext(x)[0] + '.musicxml' for x in pages]
        resultat['pages'] = [x for x in xmls if os.path.exists(x)]
        print(f"homr : {len(resultat['pages'])}/{len(pages)} page(s) lue(s)", flush=True)
        if p.returncode:
            print(p.stdout[-1500:], flush=True)
    except Exception as e:
        print(f'homr impossible : {e!r}', flush=True)
        resultat['pages'] = []


def convertir_audiveris(entree, pdf, travail):
    page = entree if pdf else preparer_image(entree, travail)
    out, mxl, journal = audiveris(page)
    il = interlignes(journal)
    petit = [x for x in il if x < MINI]
    grand = [x for x in il if x > 60]
    if petit or grand:
        ref = min(petit) if petit else max(grand)
        f = max(0.35, min(4.0, CIBLE / ref))
        print(f'Interligne {ref} px : deuxième passage à {f:.2f}×', flush=True)
        if pdf:
            dpi = int(PDF_DPI * f)
            out2, mxl2, j2 = audiveris(entree, ['-constant', f'org.audiveris.omr.image.ImageLoading.pdfResolution={dpi}'])
        else:
            out2, mxl2, j2 = audiveris(preparer_image(entree, travail, f))
        if mxl2:
            out, mxl, journal = out2, mxl2, j2
    print('\n'.join(l for l in journal.splitlines() if re.search(r'WARN|Scale\{|raw measures|part along', l))[-3000:], flush=True)
    if not mxl:
        return None
    sortie = os.path.join(travail, 'audiveris.mxl')
    fusion.main(mxl[0], sortie)
    return sortie


def convertir(entree, sortie, instrument=None):
    travail = tempfile.mkdtemp(prefix='conv-')
    pdf = est_pdf(entree)
    moteur = os.environ.get('OMR_MOTEUR', 'combine')
    res = {}
    t = None
    if moteur in ('combine', 'homr'):
        t = threading.Thread(target=homr, args=(entree, pdf, res))
        t.start()
    aud = None
    if moteur in ('combine', 'audiveris'):
        try:
            aud = convertir_audiveris(entree, pdf, travail)
        except Exception as e:
            print(f'Audiveris impossible : {e!r}', flush=True)
    if t:
        t.join()
    if res.get('pages') and enrichir.principal(sortie, res['pages'], aud, instrument):
        return 0
    if not aud:
        return 2
    if instrument:
        enrichir.instrument_seul(aud, sortie, instrument)
    else:
        shutil.copy(aud, sortie)
    return 0


if __name__ == '__main__':
    sys.exit(convertir(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] else None))
