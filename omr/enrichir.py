#!/usr/bin/env python3
"""Assemble le résultat de homr (notes et rythmes, très fiables) et celui d'Audiveris (nuances,
articulations, points d'orgue, paroles, accords, tempo, liaisons de prolongation, voltes).

1. Les pages lues par homr (un fichier MusicXML par page, une partie par portée) sont mises bout à bout.
2. Chaque portée d'Audiveris est associée à la partie homr qui lui ressemble le plus, puis les mesures
   sont alignées (programmation dynamique sur les hauteurs de notes) : seules les mesures dont les
   notes concordent reçoivent les indications d'Audiveris.
3. Les parties homr qui forment un même instrument à deux portées chez Audiveris (piano) sont réunies.
4. L'instrument choisi par l'utilisateur fixe le nom de la partie et la transposition (<transpose>).

Usage : enrichir.py SORTIE.mxl [--audiveris A.mxl] [--instrument sax-alto] PAGE1.musicxml [PAGE2…]
"""
import argparse, copy, io, math, os, re, sys, zipfile
import xml.etree.ElementTree as ET
from fractions import Fraction as F
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fusion

# code : (nom de la partie, diatonique, chromatique)
INSTRUMENTS = {
    'piano': ('Piano', 0, 0),
    'sax-alto': ('Saxophone alto', -5, -9),
    'sax-tenor': ('Saxophone ténor', -8, -14),
    'sax-soprano': ('Saxophone soprano', -1, -2),
    'sax-baryton': ('Saxophone baryton', -12, -21),
    'clarinette': ('Clarinette en si♭', -1, -2),
    'trompette': ('Trompette en si♭', -1, -2),
    'cor': ('Cor en fa', -4, -7),
    'flute': ('Flûte', 0, 0),
    'violon': ('Violon', 0, 0),
    'guitare': ('Guitare', -7, -12),
    'basse': ('Basse', -7, -12),
    'chant': ('Chant', 0, 0),
}

ORDRE_NOTE = ['grace', 'chord', 'pitch', 'unpitched', 'rest', 'duration', 'tie', 'cue', 'instrument', 'voice',
              'type', 'dot', 'accidental', 'time-modification', 'stem', 'notehead', 'notehead-text', 'staff',
              'beam', 'notations', 'lyric', 'play', 'listen']
NOTATIONS = ('articulations', 'fermata', 'ornaments', 'technical', 'dynamics', 'arpeggiate', 'non-arpeggiate')
DIR_EXCLUES = ('octave-shift', 'bracket', 'dashes', 'image', 'other-direction', 'principal-voice')
PAS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
EPS = F(1, 64)
NOM_INSTRUMENT = re.compile(r'\b(piano|pno|sax|violin|violon|vln|vl|viola|cello|vc|fl[uû]te?|fl|clar|cl|trump|tpt|tromp|'
                            r'horn|cor|bass|basse|cb|guit|gtr|voix|chant|soprano|alto|t[eé]nor|bar[iy]ton|organ|orgue|'
                            r'trombone|tbn|oboe?|hautbois|bassoon|basson|vibra|marimba|keys?)', re.I)


# ---------- lecture ----------
def charger(chemin):
    if zipfile.is_zipfile(chemin):
        _, xml, _ = fusion.lire(chemin)
    else:
        xml = open(chemin, 'rb').read()
    return ET.fromstring(xml)


def midi(note):
    p = note.find('pitch')
    if p is None:
        return None
    alt = p.findtext('alter') or '0'
    try:
        return 12 * (int(p.findtext('octave')) + 1) + PAS[p.findtext('step')] + round(float(alt))
    except (TypeError, ValueError, KeyError):
        return None


def duree(e):
    try:
        return int(float(e.findtext('duration') or 0))
    except ValueError:
        return 0


def analyser(part):
    """Pour chaque mesure : divisions courantes, durée, notes et indications avec leur début (en noires)."""
    div = 1
    res = []
    for m in part.findall('measure'):
        a = m.find('attributes')
        if a is not None and a.findtext('divisions'):
            div = int(float(a.findtext('divisions')))
        cur = fin = 0
        dern = 0
        notes, dirs = [], []
        for e in m:
            if e.tag == 'note':
                d = duree(e)
                grace = e.find('grace') is not None
                if e.find('chord') is not None:
                    debut = dern
                else:
                    debut = cur
                    dern = cur
                    if not grace:
                        cur += d
                staff = int(e.findtext('staff') or 1)
                notes.append({'el': e, 't': F(debut, div), 'midi': midi(e), 'repos': e.find('rest') is not None,
                              'grace': grace, 'staff': staff})
            elif e.tag == 'backup':
                cur -= duree(e)
            elif e.tag == 'forward':
                cur += duree(e)
            elif e.tag in ('direction', 'harmony'):
                off = e.find('offset')
                t = F(cur + (int(float(off.text)) if off is not None and off.text else 0), div)
                dirs.append({'el': e, 't': t, 'staff': int(e.findtext('staff') or 1)})
            fin = max(fin, cur)
        res.append({'m': m, 'div': div, 'len': F(fin, div), 'notes': notes, 'dirs': dirs})
    return res


# ---------- assemblage des pages homr ----------
def reechelonner(part, D):
    """Toutes les durées de la partie exprimées avec un seul nombre de divisions D."""
    div = 1
    for i, m in enumerate(part.findall('measure')):
        a = m.find('attributes')
        if a is not None and a.find('divisions') is not None:
            div = int(float(a.findtext('divisions')))
            a.remove(a.find('divisions'))
        k = D // div
        for e in m.iter():
            if e.tag in ('duration', 'offset') and e.text:
                e.text = str(int(float(e.text)) * k)
        if i == 0:
            if a is None:
                a = ET.Element('attributes')
                m.insert(0, a)
            d = ET.Element('divisions')
            d.text = str(D)
            a.insert(0, d)
        elif a is not None and len(a) == 0:
            m.remove(a)


def divisions_utilisees(part):
    return {int(float(d.text)) for d in part.iter('divisions') if d.text}


def mesure_vide(nb_noires, D):
    m = ET.Element('measure')
    n = ET.SubElement(m, 'note')
    r = ET.SubElement(n, 'rest')
    r.set('measure', 'yes')
    ET.SubElement(n, 'duration').text = str(int(nb_noires * D))
    ET.SubElement(n, 'voice').text = '1'
    return m


def assembler_pages(chemins):
    pages = []
    for c in chemins:
        try:
            r = charger(c)
            if r.findall('part') and any(p.findall('measure') for p in r.findall('part')):
                pages.append(r)
        except (ET.ParseError, OSError):
            pass
    if not pages:
        return None
    base = pages[0]
    n = max(len(p.findall('part')) for p in pages)
    divs = set()
    for p in pages:
        for part in p.findall('part'):
            divs |= divisions_utilisees(part)
    D = 1
    for d in divs or {1}:
        D = D * d // math.gcd(D, d)
    for p in pages:
        for part in p.findall('part'):
            reechelonner(part, D)
    # ajoute au besoin des parties dans la première page
    pl = base.find('part-list')
    parts0 = base.findall('part')
    for k in range(len(parts0), n):
        sp = ET.SubElement(pl, 'score-part', id=f'P{k+1}')
        ET.SubElement(sp, 'part-name').text = ''
        np_ = ET.SubElement(base, 'part', id=f'P{k+1}')
        for m in parts0[0].findall('measure'):
            np_.append(mesure_vide(analyser_len(m, D), D))
    parts0 = base.findall('part')
    for p in pages[1:]:
        ps = p.findall('part')
        ref = ps[0].findall('measure')
        for k in range(n):
            if k < len(ps):
                for m in ps[k].findall('measure'):
                    parts0[k].append(m)
            else:
                for m in ref:
                    parts0[k].append(mesure_vide(analyser_len(m, D), D))
    for part in parts0:
        for i, m in enumerate(part.findall('measure')):
            m.set('number', str(i + 1))
    return base, D


def analyser_len(m, D):
    cur = fin = 0
    for e in m:
        if e.tag == 'note' and e.find('chord') is None and e.find('grace') is None:
            cur += duree(e)
        elif e.tag == 'backup':
            cur -= duree(e)
        elif e.tag == 'forward':
            cur += duree(e)
        fin = max(fin, cur)
    return F(fin, D)


# ---------- alignement ----------
def similarite(a, b):
    if not a and not b:
        return 0.6
    if not a or not b:
        return 0.0
    ra, rb = {}, {}
    for x in a:
        ra[x] = ra.get(x, 0) + 1
    for x in b:
        rb[x] = rb.get(x, 0) + 1
    com = sum(min(v, rb.get(k, 0)) for k, v in ra.items())
    return 2 * com / (len(a) + len(b))


def hauteurs(mes, staff=None):
    return [n['midi'] for n in mes['notes'] if n['midi'] is not None and not n['grace']
            and (staff is None or n['staff'] == staff)]


def aligner(A, H):
    """A, H : listes de multisets de hauteurs. Renvoie (score, [(i, j, sim)])."""
    na, nh = len(A), len(H)
    S = [[similarite(A[i], H[j]) for j in range(nh)] for i in range(na)]
    dp = [[0.0] * (nh + 1) for _ in range(na + 1)]
    bt = [[0] * (nh + 1) for _ in range(na + 1)]
    for i in range(1, na + 1):
        for j in range(1, nh + 1):
            opts = (dp[i-1][j-1] + S[i-1][j-1] - 0.35, dp[i-1][j], dp[i][j-1])
            k = max(range(3), key=lambda x: opts[x])
            dp[i][j], bt[i][j] = opts[k], k
    i, j, paires = na, nh, []
    while i > 0 and j > 0:
        k = bt[i][j]
        if k == 0:
            paires.append((i - 1, j - 1, S[i-1][j-1]))
            i, j = i - 1, j - 1
        elif k == 1:
            i -= 1
        else:
            j -= 1
    paires.reverse()
    return dp[na][nh], paires


def parole_valide(l):
    t = ''.join(l.itertext()).strip()
    return any(c.isalpha() for c in t) and not re.search(r'www|https?:|\.(org|com|net|fr)\b|©', t, re.I)


def compter_paroles(part):
    return sum(1 for n in part.iter('note') for l in n.findall('lyric') if parole_valide(l))


# ---------- insertion ----------
def inserer_note(note, el):
    rang = ORDRE_NOTE.index(el.tag) if el.tag in ORDRE_NOTE else len(ORDRE_NOTE)
    pos = len(note)
    for i, c in enumerate(note):
        if c.tag in ORDRE_NOTE and ORDRE_NOTE.index(c.tag) > rang:
            pos = i
            break
    note.insert(pos, el)


def inserer_au_temps(mesure, t, el, D):
    """Place une indication avant la première note (première voix) qui commence à t ou après."""
    q = t * D
    cur = 0
    for i, e in enumerate(list(mesure)):
        if e.tag == 'backup':
            mesure.insert(i, el)
            return
        if e.tag in ('note', 'forward') and e.find('chord') is None:
            if cur >= q - EPS * D:
                mesure.insert(i, el)
                return
            if e.tag == 'forward' or e.find('grace') is None:
                cur += duree(e)
    idx = len(mesure)
    for i, e in enumerate(mesure):
        if e.tag == 'barline' and e.get('location', 'right') == 'right':
            idx = i
            break
    mesure.insert(idx, el)


def copier_direction(d, nouvelle_portee=None):
    d = copy.deepcopy(d)
    for dt in list(d.findall('direction-type')):
        if any(c.tag in DIR_EXCLUES for c in dt):
            d.remove(dt)
            continue
        for w in dt.findall('words'):
            txt = (w.text or '').strip()
            if len(txt) > 40 or not any(ch.isalpha() for ch in txt):
                dt.remove(w)
        if len(dt) == 0:
            d.remove(dt)
    if d.tag == 'direction' and d.find('direction-type') is None:
        return None  # MusicXML exige au moins un direction-type
    for o in d.findall('offset'):
        d.remove(o)
    s = d.find('staff')
    if s is not None:
        if nouvelle_portee is None:
            d.remove(s)
        else:
            s.text = str(nouvelle_portee)
    for v in d.findall('voice'):
        d.remove(v)
    return d


def signature(d):
    """Ce que dit une indication : {('dynamics', None), ('words', 'allegro'), ('wedge', 'crescendo'), …}"""
    sig = set()
    for dt in d.findall('direction-type'):
        for c in dt:
            if c.tag == 'words':
                sig.add(('words', (c.text or '').strip().lower()))
            elif c.tag == 'wedge':
                sig.add(('wedge', c.get('type')))
            else:
                sig.add((c.tag, None))
    if d.tag == 'harmony':
        sig.add(('harmony', None))
    return sig


def deja_present(mh, d, t):
    """homr lit lui-même nuances et articulations simples : pas de doublon."""
    sig = signature(d)
    for x in mh['dirs']:
        sx = signature(x['el'])
        proche = abs(x['t'] - t) <= F(1, 2)
        for k in sig & sx:
            if k[0] == 'words' or k[0] == 'metronome' or proche:
                return True
    return False


def transferer_notes(ma, mh, staff, paroles=True):
    """Copie articulations, points d'orgue, ornements, liaisons de prolongation et paroles."""
    na = [n for n in ma['notes'] if n['staff'] == staff and not n['grace']]
    nh = [n for n in mh['notes'] if not n['grace']]
    par_index = len(na) == len(nh)
    nb = 0
    for k, a in enumerate(na):
        el = a['el']
        notations = [c for nt in el.findall('notations') for c in nt if c.tag in NOTATIONS]
        ties = el.findall('tie')
        tieds = [c for nt in el.findall('notations') for c in nt if c.tag == 'tied']
        lyrics = [l for l in el.findall('lyric') if paroles and parole_valide(l)]
        if not (notations or ties or lyrics):
            continue
        cands = [h for h in nh if abs(h['t'] - a['t']) <= EPS and h['midi'] == a['midi']]
        exacte = bool(cands)
        if not cands:
            meme_t = [h for h in nh if abs(h['t'] - a['t']) <= EPS]
            if len(meme_t) == 1:
                cands = meme_t
            elif par_index and (nh[k]['midi'] == a['midi'] or a['midi'] is None or nh[k]['midi'] is None):
                cands = [nh[k]]
                exacte = nh[k]['midi'] == a['midi']
        if not cands:
            continue
        h = cands[0]['el']
        if notations:
            nt = h.find('notations')
            if nt is None:
                nt = ET.Element('notations')
                inserer_note(h, nt)
            for c in notations:
                exist = nt.find(c.tag)
                if c.tag in ('articulations', 'ornaments', 'technical', 'dynamics') and exist is not None:
                    for cc in c:
                        if exist.find(cc.tag) is None:
                            exist.append(copy.deepcopy(cc))
                elif exist is None or c.tag == 'fermata':
                    if not (c.tag == 'fermata' and exist is not None):
                        nt.append(copy.deepcopy(c))
            nb += 1
        if exacte and (ties or tieds) and h.find('tie') is None:
            for t in ties:
                inserer_note(h, copy.deepcopy(t))
            if tieds:
                nt = h.find('notations')
                if nt is None:
                    nt = ET.Element('notations')
                    inserer_note(h, nt)
                for t in tieds:
                    nt.append(copy.deepcopy(t))
        if lyrics and h.find('lyric') is None and a['midi'] is not None:
            # les paroles vont sur la note de la première voix au même temps
            hl = [x for x in nh if abs(x['t'] - a['t']) <= EPS and x['midi'] is not None]
            cible = hl[0]['el'] if hl else h
            if cible.find('lyric') is None:
                for l in lyrics:
                    inserer_note(cible, copy.deepcopy(l))
    return nb


def transferer_barres(ma, mh):
    for b in ma['m'].findall('barline'):
        end = b.find('ending')
        if end is None:
            continue
        loc = b.get('location', 'right')
        cible = next((x for x in mh['m'].findall('barline') if x.get('location', 'right') == loc), None)
        if cible is not None and cible.find('ending') is not None:
            continue
        if cible is None:
            cible = ET.Element('barline', location=loc)
            if loc == 'left':
                mh['m'].insert(0, cible)
            else:
                mh['m'].append(cible)
        rep = cible.find('repeat')
        pos = list(cible).index(rep) if rep is not None else len(cible)
        cible.insert(pos, copy.deepcopy(end))


def nettoyer_paires(part):
    """Retire soufflets (crescendo) et voltes sans fin ou sans début."""
    ouverts = {}
    a_retirer = []
    for m in part.findall('measure'):
        for d in m.findall('direction'):
            for dt in d.findall('direction-type'):
                for w in dt.findall('wedge'):
                    n = w.get('number', '1')
                    if w.get('type') in ('crescendo', 'diminuendo'):
                        if n in ouverts:
                            a_retirer.append(ouverts[n])
                        ouverts[n] = (m, d, dt)
                    elif w.get('type') == 'stop':
                        if n in ouverts:
                            del ouverts[n]
                        else:
                            a_retirer.append((m, d, dt))
    a_retirer += list(ouverts.values())
    for m, d, dt in a_retirer:
        if dt in list(d):
            d.remove(dt)
        if d.find('direction-type') is None and d in list(m):
            m.remove(d)
    ouvert = None
    for m in part.findall('measure'):
        for b in m.findall('barline'):
            e = b.find('ending')
            if e is None:
                continue
            if e.get('type') == 'start':
                if ouvert is not None:
                    ouvert[0].remove(ouvert[1])
                ouvert = (b, e)
            elif ouvert is None:
                b.remove(e)
            else:
                ouvert = None
    if ouvert is not None:
        ouvert[0].remove(ouvert[1])


# ---------- réunion des portées d'un même instrument ----------
def reunir(base, haut, bas, D):
    """La partie `bas` devient la portée 2 de la partie `haut`."""
    mh, mb = haut.findall('measure'), bas.findall('measure')
    for i, m in enumerate(mh):
        long_ = analyser_len(m, D)
        for n in m.findall('note'):
            s = n.find('staff')
            if s is None:
                s = ET.Element('staff')
                inserer_note(n, s)
            s.text = '1'
        if i < len(mb):
            b = mb[i]
            ab = b.find('attributes')
            if i == 0 or ab is not None:
                ah = m.find('attributes')
                if ah is None:
                    ah = ET.Element('attributes')
                    m.insert(0, ah)
                if i == 0:
                    st = ET.Element('staves')
                    st.text = '2'
                    ah.append(st)
                if ab is not None:
                    for c in ab.findall('clef'):
                        c = copy.deepcopy(c)
                        c.set('number', '2')
                        ah.append(c)
                for c in ah.findall('clef'):
                    if c.get('number') is None:
                        c.set('number', '1')
                rang = {t: k for k, t in enumerate(fusion.ORDRE)}
                ah[:] = sorted(list(ah), key=lambda e: rang.get(e.tag, 99))
            pos = len(m)
            for k, e in enumerate(m):
                if e.tag == 'barline' and e.get('location', 'right') == 'right':
                    pos = k
                    break
            ins = []
            if long_ > 0:
                bk = ET.Element('backup')
                ET.SubElement(bk, 'duration').text = str(int(long_ * D))
                ins.append(bk)
            for e in b:
                if e.tag in ('attributes', 'print', 'barline'):
                    continue
                e = copy.deepcopy(e)
                if e.tag == 'note':
                    v = e.find('voice')
                    if v is None:
                        v = ET.Element('voice')
                        inserer_note(e, v)
                    v.text = str(int(v.text or 1) + 4)
                    s = e.find('staff')
                    if s is None:
                        s = ET.Element('staff')
                        inserer_note(e, s)
                    s.text = '2'
                elif e.tag in ('direction', 'harmony'):
                    s = e.find('staff')
                    if s is None:
                        s = ET.SubElement(e, 'staff')
                    s.text = '2'
                ins.append(e)
            for k, e in enumerate(ins):
                m.insert(pos + k, e)
    base.remove(bas)
    pl = base.find('part-list')
    for sp in pl.findall('score-part'):
        if sp.get('id') == bas.get('id'):
            pl.remove(sp)


# ---------- programme principal ----------
def nom_partie(base, part):
    for sp in base.find('part-list').findall('score-part'):
        if sp.get('id') == part.get('id'):
            return sp
    return None


def appliquer_instrument(base, code):
    if code not in INSTRUMENTS:
        return
    nom, dia, chro = INSTRUMENTS[code]
    parts = base.findall('part')
    for k, part in enumerate(parts):
        sp = nom_partie(base, part)
        if sp is not None:
            pn = sp.find('part-name')
            if pn is None:
                pn = ET.SubElement(sp, 'part-name')
            pn.text = nom if len(parts) == 1 else f'{nom} {k+1}'
        if not chro:
            continue
        ms = part.findall('measure')
        if not ms:
            continue
        a = ms[0].find('attributes')
        if a is None:
            a = ET.Element('attributes')
            ms[0].insert(0, a)
        for t in a.findall('transpose'):
            a.remove(t)
        t = ET.Element('transpose')
        ET.SubElement(t, 'diatonic').text = str(dia)
        ET.SubElement(t, 'chromatic').text = str(chro)
        a.append(t)
        rang = {x: i for i, x in enumerate(fusion.ORDRE)}
        a[:] = sorted(list(a), key=lambda e: rang.get(e.tag, 99))


def nommer(base, aud_noms):
    for k, part in enumerate(base.findall('part')):
        sp = nom_partie(base, part)
        if sp is None:
            continue
        pn = sp.find('part-name')
        if pn is None:
            pn = ET.SubElement(sp, 'part-name')
        staves = part.find('measure/attributes/staves')
        nom = aud_noms.get(part.get('id'))
        if staves is not None and staves.text == '2':
            pn.text = nom or 'Piano'
        elif nom:
            pn.text = nom
        elif (pn.text or '').strip().lower() in ('', 'voice'):
            pn.text = f'Partie {k+1}' if len(base.findall('part')) > 1 else 'Partie'


def enrichir(base, D, aud):
    """Transfère les indications d'Audiveris dans la partition homr `base`. Renvoie un compte rendu."""
    hparts = base.findall('part')
    H = [analyser(p) for p in hparts]
    Hh = [[hauteurs(m) for m in h] for h in H]
    aparts = aud.findall('part')
    noms_aud = {sp.get('id'): (sp.findtext('part-name') or '').strip() for sp in aud.iter('score-part')}
    slots = []
    paroles = {}
    for ap in aparts:
        nb_notes = sum(1 for n in ap.iter('note') if n.find('rest') is None)
        # quelques mots isolés sont en général du texte de bas de page mal lu, pas des paroles
        paroles[ap.get('id')] = compter_paroles(ap) >= max(8, nb_notes // 4)
        A = analyser(ap)
        st = ap.find('measure/attributes/staves')
        n = int(st.text) if st is not None and st.text else 1
        for s in range(1, n + 1):
            slots.append((ap, s, n, A, [hauteurs(m, s) for m in A]))
    # association portée Audiveris -> partie homr (la meilleure d'abord)
    scores = []
    for i, sl in enumerate(slots):
        for j in range(len(hparts)):
            sc, paires = aligner(sl[4], Hh[j])
            scores.append((sc, i, j, paires))
    scores.sort(key=lambda x: -x[0])
    pris_s, pris_h, assoc = set(), set(), {}
    for sc, i, j, paires in scores:
        if i in pris_s or j in pris_h or sc <= 0:
            continue
        pris_s.add(i)
        pris_h.add(j)
        assoc[i] = (j, paires)
    rapport = {'mesures': 0, 'indications': 0, 'notes': 0}
    for i, (j, paires) in assoc.items():
        ap, s, n, A, _ = slots[i]
        for ia, jh, sim in paires:
            if sim < 0.5:
                continue
            ma, mh = A[ia], H[j][jh]
            rapport['mesures'] += 1
            for d in ma['dirs']:
                if d['staff'] != s:
                    continue
                if d['el'].tag == 'direction' and s > 1 and any(x.tag == 'metronome' for x in d['el'].iter()):
                    continue
                c = copier_direction(d['el'])
                if c is None or deja_present(mh, c, d['t']):
                    continue
                inserer_au_temps(mh['m'], min(d['t'], mh['len']), c, D)
                rapport['indications'] += 1
            rapport['notes'] += transferer_notes(ma, mh, s, paroles[ap.get('id')])
            if s == 1:
                transferer_barres(ma, mh)
    for p in hparts:
        nettoyer_paires(p)
    # instruments à deux portées
    noms = {}
    for ap in aparts:
        sl = [i for i, x in enumerate(slots) if x[0] is ap]
        nom = noms_aud.get(ap.get('id'), '')
        if not NOM_INSTRUMENT.search(nom) or len(nom) > 30:
            nom = ''
        if len(sl) == 2 and all(i in assoc for i in sl):
            jh, jb = assoc[sl[0]][0], assoc[sl[1]][0]
            if jb == jh + 1:
                noms[hparts[jh].get('id')] = nom
                reunir(base, hparts[jh], hparts[jb], D)
                continue
        for i in sl:
            if i in assoc and nom:
                noms[hparts[assoc[i][0]].get('id')] = nom
    nommer(base, noms)
    return rapport


def ecrire(base, sortie):
    xml = ET.tostring(base, encoding='utf-8', xml_declaration=True)
    xml = xml.replace(b"<?xml version='1.0' encoding='utf-8'?>",
                      b'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">')
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr(zipfile.ZipInfo('mimetype'), 'application/vnd.recordare.musicxml', compress_type=zipfile.ZIP_STORED)
        z.writestr('META-INF/container.xml', '<?xml version="1.0" encoding="UTF-8"?><container><rootfiles>'
                   '<rootfile full-path="partition.musicxml" media-type="application/vnd.recordare.musicxml+xml"/>'
                   '</rootfiles></container>')
        z.writestr('partition.musicxml', xml)
    open(sortie, 'wb').write(buf.getvalue())


def principal(sortie, pages, audiveris=None, instrument=None):
    """Renvoie True si un résultat homr a été écrit."""
    r = assembler_pages(pages)
    if r is None:
        return False
    base, D = r
    if audiveris:
        try:
            aud = charger(audiveris)
            rp = enrichir(base, D, aud)
            print(f"Audiveris → homr : {rp['mesures']} mesures alignées, {rp['indications']} indications, "
                  f"{rp['notes']} notes annotées", flush=True)
        except Exception as e:  # l'enrichissement ne doit jamais faire échouer la conversion
            print(f'Enrichissement impossible : {e!r}', flush=True)
            base, D = assembler_pages(pages)
            nommer(base, {})
    else:
        nommer(base, {})
    if instrument:
        appliquer_instrument(base, instrument)
    ecrire(base, sortie)
    return True


def instrument_seul(entree, sortie, instrument):
    """Applique l'instrument à un .mxl existant (repli Audiveris seul)."""
    base = charger(entree)
    appliquer_instrument(base, instrument)
    ecrire(base, sortie)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('sortie')
    ap.add_argument('pages', nargs='+')
    ap.add_argument('--audiveris')
    ap.add_argument('--instrument')
    a = ap.parse_args()
    sys.exit(0 if principal(a.sortie, a.pages, a.audiveris, a.instrument) else 2)
