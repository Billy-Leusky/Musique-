"""Petit serveur HTTP : POST /convertir (corps = PDF ou image) -> fichier MusicXML compressé (.mxl).
Lance Audiveris en mode batch. Une seule conversion à la fois."""
import glob, os, shutil, subprocess, tempfile, threading, zipfile, io
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX = 40 * 1024 * 1024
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
    def _send(self, code, body, ctype='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._send(200, b'{"ok":true}')

    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > MAX:
            return self._send(413, b'{"erreur":"Fichier vide ou trop gros (40 Mo max)."}')
        data = self.rfile.read(n)
        ext = ext_of(data)
        if not ext:
            return self._send(415, b'{"erreur":"Format non reconnu : envoie un PDF, PNG, JPG ou TIFF."}')
        with LOCK:
            d = tempfile.mkdtemp()
            try:
                src = os.path.join(d, 'partition' + ext)
                open(src, 'wb').write(data)
                out = os.path.join(d, 'out')
                os.makedirs(out)
                p = subprocess.run([BIN, '-batch', '-export', '-output', out, '--', src],
                                   capture_output=True, text=True, timeout=600)
                files = glob.glob(os.path.join(out, '**', '*.mxl'), recursive=True)
                if not files:
                    log = (p.stdout + p.stderr)[-1500:]
                    print(log, flush=True)
                    return self._send(422, ('{"erreur":"Aucune portée reconnue dans ce fichier."}').encode())
                body = open(merge(files), 'rb').read()
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.recordare.musicxml')
                self.send_header('X-Pages', str(len(files)))
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except subprocess.TimeoutExpired:
                self._send(504, b'{"erreur":"La conversion a pris trop de temps."}')
            finally:
                shutil.rmtree(d, ignore_errors=True)

ThreadingHTTPServer(('0.0.0.0', 8080), H).serve_forever()
