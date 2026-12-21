# Conversion de partitions (PDF / image → MusicXML)

Le bouton « 🎼 Convertir en partition jouable » de la liseuse utilise une chaîne entièrement gratuite :

1. **L'app** envoie le PDF ou l'image au relais (`POST /convertir`), puis suit l'avancement (`GET /etat/:id`) et récupère le résultat (`GET /resultat/:id`).
2. **Le relais** (`src/index.js`) est un Worker Cloudflare de l'offre gratuite. Il garde le fichier dans un Durable Object (stockage SQLite) et lance la tâche GitHub `conversion-partition.yml`. Il limite à 60 conversions par jour et efface tout sous 3 heures.
3. **La tâche GitHub Actions** (`.github/workflows/conversion-partition.yml`) télécharge le fichier, lance Audiveris 5.11.0 (licence AGPL-3.0, https://github.com/Audiveris/audiveris) et renvoie le fichier `.mxl`. Elle prouve son identité au relais avec un jeton OIDC signé par GitHub, donc il n'y a aucun secret partagé.

## Mise en place

1. Crée un jeton GitHub « fine-grained » limité au dépôt `musique-`, avec la permission **Actions : Read and write**.
2. Déploie le relais : `cd omr && npm install && npx wrangler deploy`.
3. Ajoute le jeton au Worker : `npx wrangler secret put GH_TOKEN`, ou dans le tableau de bord Cloudflare (Worker `musique-omr` › Settings › Variables and Secrets).
4. L'adresse du relais (`https://musique-omr.<sous-domaine>.workers.dev`) doit être la même dans `liseuse.js` (`RELAIS`) et dans la tâche GitHub (`RELAIS`).

## Variante auto-hébergée

`Dockerfile` et `serveur.py` forment un conteneur Audiveris autonome qui répond à `POST /convertir`. Pour l'essayer :

```
docker build -t omr .
docker run -p 7860:7860 omr
curl --data-binary @partition.pdf localhost:7860/convertir -o partition.mxl
```

L'image télécharge elle-même Audiveris.
