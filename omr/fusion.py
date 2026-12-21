#!/usr/bin/env python3
"""Recolle les parties qu'Audiveris a coupées en plusieurs morceaux.

Audiveris relie les lignes d'une page grâce au nom de l'instrument imprimé à gauche. Quand ce nom
change d'une ligne à l'autre (« Violon » puis « Vl. ») ou qu'il est mal lu, un même instrument devient
plusieurs parties, chacune pleine de mesures vides là où elle n'apparaît pas. Ce script repère, ligne par
ligne, les parties réellement affichées (staff-details print-object) et fusionne celles qui ne
s'affichent jamais en même temps et ont le même nombre de portées.

Usage : fusion.py entree.mxl sortie.mxl
"""
import copy, sys, zipfile, io
import xml.etree.ElementTree as ET

ETATS = ('divisions', 'key', 'time', 'clef')
ORDRE = ['footnote', 'level', 'divisions', 'key', 'time', 'staves', 'part-symbol', 'instruments', 'clef',
         'staff-details', 'transpose', 'for-part', 'directive', 'measure-style']


def lire(chemin):
    z = zipfile.ZipFile(chemin)
    noms = z.namelist()
    racine = None
    if 'META-INF/container.xml' in noms:
        c = ET.fromstring(z.read('META-INF/container.xml'))
        for e in c.iter():
            if e.tag.endswith('rootfile') and e.get('full-path'):
                racine = e.get('full-path')
                break
    if not racine:
        racine = next(n for n in noms if n.endswith(('.xml', '.musicxml')) and not n.startswith('META-INF'))
    return racine, z.read(racine), {n: z.read(n) for n in noms if n != racine}


def debuts_systemes(part):
    out = []
    for i, m in enumerate(part.findall('measure')):
        p = m.find('print')
        if i == 0 or (p is not None and (p.get('new-system') == 'yes' or p.get('new-page') == 'yes')):
            out.append(i)
    return out


def presence(part, debuts, n):
    ms = part.findall('measure')
    pres, cur = [], True
    for k, d in enumerate(debuts):
        fin = debuts[k + 1] if k + 1 < len(debuts) else n
        vals = [sd.get('print-object') for m in ms[d:fin] for sd in m.iter('staff-details') if sd.get('print-object')]
        if vals:
            cur = 'yes' in vals
        # une partie qui contient des notes est forcément présente
        if any(nt.find('rest') is None for m in ms[d:fin] for nt in m.findall('note')):
            cur = True
        pres.append(cur)
    return pres


def nb_portees(part):
    for m in part.findall('measure'):
        s = m.find('attributes/staves')
        if s is not None:
            return int(s.text)
    return 1


def etats(part):
    """État (divisions, armure, chiffrage, clés) valable au début de chaque mesure."""
    cur, out = {}, []
    for m in part.findall('measure'):
        out.append({k: list(v) for k, v in cur.items()})
        for a in m.findall('attributes'):
            for t in ETATS:
                els = a.findall(t)
                if els:
                    if t == 'clef':
                        # une clé par portée
                        par = {c.get('number', '1'): c for c in cur.get('clef', [])}
                        for c in els:
                            par[c.get('number', '1')] = c
                        cur['clef'] = list(par.values())
                    else:
                        cur[t] = els
    return out


def cle(e):
    return ET.tostring(e)


def injecter(mesure, etat, courant):
    """Ajoute à la mesure l'état de sa partie d'origine, seulement ce qui diffère de l'état courant
    de la partie fusionnée (sinon l'affichage répéterait chiffrage et clés à chaque changement)."""
    a = mesure.find('attributes')
    ajouts = []
    for t in ETATS:
        if a is not None and a.find(t) is not None:
            continue
        for e in etat.get(t, []):
            prec = [c for c in courant.get(t, []) if c.get('number', '1') == e.get('number', '1')] if t == 'clef' else courant.get(t, [])
            if not prec or all(cle(e) != cle(c) for c in prec):
                ajouts.append(copy.deepcopy(e))
    if not ajouts:
        return
    if a is None:
        a = ET.Element('attributes')
        pos = 1 if len(mesure) and list(mesure)[0].tag == 'print' else 0
        mesure.insert(pos, a)
    for e in ajouts:
        a.append(e)
    a[:] = sorted(list(a), key=lambda e: ORDRE.index(e.tag) if e.tag in ORDRE else 99)


def suivre(courant, mesure):
    for a in mesure.findall('attributes'):
        for t in ETATS:
            els = a.findall(t)
            if not els:
                continue
            if t == 'clef':
                par = {c.get('number', '1'): c for c in courant.get('clef', [])}
                for c in els:
                    par[c.get('number', '1')] = c
                courant['clef'] = list(par.values())
            else:
                courant[t] = els


def fusionner(xml):
    root = ET.fromstring(xml)
    parts = root.findall('part')
    if len(parts) < 2:
        return xml, 0
    n = min(len(p.findall('measure')) for p in parts)
    if any(len(p.findall('measure')) != n for p in parts):
        return xml, 0
    debuts = debuts_systemes(parts[0])
    pres = [presence(p, debuts, n) for p in parts]
    portees = [nb_portees(p) for p in parts]
    groupes = []  # [indices de parties], présence cumulée
    for i in range(len(parts)):
        for g in groupes:
            if portees[g['idx'][0]] == portees[i] and not any(a and b for a, b in zip(g['pres'], pres[i])):
                g['idx'].append(i)
                g['pres'] = [a or b for a, b in zip(g['pres'], pres[i])]
                break
        else:
            groupes.append({'idx': [i], 'pres': list(pres[i])})
    if len(groupes) == len(parts):
        return xml, 0
    sys_de = []
    for k, d in enumerate(debuts):
        fin = debuts[k + 1] if k + 1 < len(debuts) else n
        sys_de += [k] * (fin - d)
    plist = root.find('part-list')
    gardes = set()
    for g in groupes:
        idx = g['idx']
        base = parts[idx[0]]
        gardes.add(base.get('id'))
        if len(idx) == 1:
            continue
        mesures = {i: parts[i].findall('measure') for i in idx}
        etat = {i: etats(parts[i]) for i in idx}
        nouvelles, source_prec, courant = [], None, {}
        for j in range(n):
            s = sys_de[j]
            src = next((i for i in idx if pres[i][s]), idx[0])
            m = copy.deepcopy(mesures[src][j])
            if source_prec is not None and src != source_prec:
                injecter(m, etat[src][j], courant)
            suivre(courant, m)
            source_prec = src
            nouvelles.append(m)
        for m in base.findall('measure'):
            base.remove(m)
        for m in nouvelles:
            for sd in m.iter('staff-details'):
                if sd.get('print-object') == 'no':
                    sd.set('print-object', 'yes')
            base.append(m)
    for p in parts:
        if p.get('id') not in gardes:
            root.remove(p)
    if plist is not None:
        for sp in list(plist):
            if sp.tag == 'score-part' and sp.get('id') not in gardes:
                plist.remove(sp)
    decl = b'<?xml version="1.0" encoding="UTF-8"?>\n'
    return decl + ET.tostring(root, encoding='utf-8'), len(parts) - len(groupes)


def main(entree, sortie):
    racine, xml, autres = lire(entree)
    nouveau, nb = fusionner(xml)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        if 'mimetype' in autres:
            z.writestr(zipfile.ZipInfo('mimetype'), autres.pop('mimetype'), compress_type=zipfile.ZIP_STORED)
        for k, v in autres.items():
            z.writestr(k, v)
        z.writestr(racine, nouveau)
    open(sortie, 'wb').write(buf.getvalue())
    print(f'{nb} partie(s) recollée(s)')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
