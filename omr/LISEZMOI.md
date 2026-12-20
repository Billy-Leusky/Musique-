# Service de reconnaissance de partitions (Audiveris)

Convertit un PDF ou une image de partition en MusicXML (.mxl) pour la Boîte à outils musique.

- `Dockerfile` + `serveur.py` : conteneur Audiveris 5.11.0 (licence AGPL-3.0, https://github.com/Audiveris/audiveris), qui répond à `POST /convertir`.
- `src/index.js` + `wrangler.jsonc` : Worker Cloudflare qui reçoit les fichiers de l'app et les transmet au conteneur (Cloudflare Containers, offre Workers Paid).

Déploiement : télécharger `Audiveris-5.11.0-ubuntu24.04-x86_64.deb` depuis les releases d'Audiveris sous le nom `Audiveris.deb` dans ce dossier, puis `npm install && npx wrangler deploy`.

Test local : `docker build -t omr . && docker run -p 8080:8080 omr`, puis `curl --data-binary @partition.pdf localhost:8080/convertir -o partition.mxl`.
