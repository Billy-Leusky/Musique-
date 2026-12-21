"""Petit serveur HTTP : POST /convertir (corps = PDF ou image) -> fichier MusicXML compressé (.mxl).
Lance Audiveris en mode batch. Une seule conversion à la fois."""
import re, urllib.parse, glob, os, shutil, subprocess, tempfile, threading, zipfile, io
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX = 40 * 1024 * 1024
ORIGINES = ['https://billy-leusky.github.io', 'http://localhost:8123', 'http://127.0.0.1:8123']
PORT = int(os.environ.get('PORT', '7860'))
LOCK = threading.Lock()
EXT = {b'%PDF': '.pdf', b'\x89PNG': '.png', b'\xff\xd8\xff': '.jpg', b'II*\x00': '.tif', b'MM\x00*': '.tif'}
BIN = next((p for p in ['/opt/audiveris/bin/Audiveris', '/opt/audiveris/bin/audiveris'] if os.path.exists(p)), shutil.which('audiveris') or 'audiveris')

def ext_of(data):
    for k, v in EXT.items():
        if data.startswith(k):
            return v
    return None

def merge(files):
    """Plusieurs mouvements/pages -> on garde le plus long (le premier en cas d'égalité)."""
    return max(files, key=os.path.getsize)

class H(BaseHTTPRequestHandler):
    def _cors(self):
        o = self.headers.get('Origin')
        self.send_header('Access-Control-Allow-Origin', o if o in ORIGINES else ORIGINES[0])
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Expose-Headers', 'X-Pages')
        self.send_header('Access-Control-Max-Age', '86400')
        self.send_header('Vary', 'Origin')

    def _send(self, code, body, ctype='application/json; charset=utf-8'):
        self.send_response(code)
        self._cors()
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        self._send(200, '{"service":"Reconnaissance de partitions (Audiveris)","ok":true}'.encode())

    def do_POST(self):
        o = self.headers.get('Origin')
        if o and o not in ORIGINES:
            return self._send(403, '{"erreur":"Origine non autorisée."}'.encode())
        if self.path.split('?')[0] != '/convertir':
            return self._send(404, '{"erreur":"Adresse inconnue."}'.encode())
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > MAX:
            return self._send(413, '{"erreur":"Fichier vide ou trop gros (40 Mo max)."}'.encode())
        data = self.rfile.read(n)
        ext = ext_of(data)
        if not ext:
            return self._send(415, '{"erreur":"Format non reconnu : envoie un PDF, PNG, JPG ou TIFF."}'.encode())
        with LOCK:
            d = tempfile.mkdtemp()
            try:
                src = os.path.join(d, 'partition' + ext)
                open(src, 'wb').write(data)
                res = os.path.join(d, 'resultat.mxl')
                q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
                ins = (q.get('instrument') or [''])[0]
                ins = ins if re.fullmatch(r'[a-z-]{0,20}', ins) else ''
                p = subprocess.run(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'convertir.py'), src, res, ins],
                                   capture_output=True, text=True, timeout=1900)
                if p.returncode != 0 or not os.path.exists(res):
                    print((p.stdout + p.stderr)[-1500:], flush=True)
                    return self._send(422, '{"erreur":"Aucune portée reconnue dans ce fichier."}'.encode())
                body = open(res, 'rb').read()
                self.send_response(200)
                self._cors()
                self.send_header('Content-Type', 'application/vnd.recordare.musicxml')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except subprocess.TimeoutExpired:
                self._send(504, '{"erreur":"La conversion a pris trop de temps."}'.encode())
            finally:
                shutil.rmtree(d, ignore_errors=True)

ThreadingHTTPServer(('0.0.0.0', PORT), H).serve_forever()
