#!/usr/bin/env python3
"""Conversion d'un PDF ou d'une image de partition en MusicXML (.mxl) avec Audiveris.

Améliorations par rapport à un simple appel d'Audiveris :
1. Image : redressée selon l'orientation de l'appareil photo, mise en niveaux de gris, fond blanchi.
2. Si les portées sont trop petites (interligne mesuré par Audiveris sous 16 pixels), la page est
   agrandie (image) ou relue à une résolution plus haute (PDF), puis reconnue une deuxième fois.
3. Les parties coupées en plusieurs morceaux sont recollées (fusion.py).

Usage : convertir.py ENTREE SORTIE.mxl     (code 2 si aucune portée n'a été reconnue)
"""
import glob, os, re, shutil, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fusion

AUDIVERIS = os.environ.get('OMR_AUDIVERIS', '/opt/audiveris/bin/Audiveris')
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


def convertir(entree, sortie):
    travail = tempfile.mkdtemp(prefix='conv-')
    pdf = est_pdf(entree)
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
        return 2
    fusion.main(mxl[0], sortie)
    return 0


if __name__ == '__main__':
    sys.exit(convertir(sys.argv[1], sys.argv[2]))
