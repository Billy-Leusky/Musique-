# Conversion de partitions (PDF / image → MusicXML)

Le bouton « 🎼 Convertir en partition jouable » de la liseuse utilise une chaîne entièrement gratuite :

1. **L'app** envoie le PDF ou l'image au relais (`POST /convertir`), puis suit l'avancement (`GET /etat/:id`) et récupère le résultat (`GET /resultat/:id`).
2. **Le relais** (`src/index.js`) est un Worker Cloudflare de l'offre gratuite. Il garde le fichier dans un Durable Object (stockage SQLite) et lance la tâche GitHub `conversion-partition.yml`. Il limite à 60 conversions par jour et efface tout sous 3 heures.
3. **La tâche GitHub Actions** (`.github/workflows/conversion-partition.yml`) télécharge le fichier, lance `convertir.py` (homr 1.0.0, https://github.com/liebharc/homr, et Audiveris 5.11.0, https://github.com/Audiveris/audiveris, tous deux sous licence AGPL-3.0) et renvoie le fichier `.mxl`. Elle prouve son identité au relais avec un jeton OIDC signé par GitHub, donc il n'y a aucun secret partagé.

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

## Qualité de la reconnaissance

`convertir.py` lance deux logiciels en même temps :
- **homr** (réseau de neurones) lit les notes, les rythmes, les reprises et les nuances simples. Il est bien plus fiable qu'Audiveris, surtout sur les photos.
- **Audiveris** apporte ce que homr ne lit pas : soufflets (crescendo, decrescendo), articulations et points d'orgue manquants, paroles, accords, tempo, liaisons de prolongation et voltes.

`enrichir.py` assemble les deux. Il met bout à bout les pages lues par homr, puis associe chaque portée d'Audiveris à la partie homr qui lui ressemble le plus. Il aligne ensuite les mesures sur les hauteurs de notes, et seules les mesures où les deux logiciels sont d'accord reçoivent les indications d'Audiveris, sans doublon. Les deux portées d'un piano sont réunies en une seule partie. Enfin, l'instrument choisi dans l'app fixe le nom de la partie et sa transposition (`<transpose>`), pour que le lecteur joue les sons réels d'un saxophone, d'une clarinette, etc. Si homr échoue, le résultat d'Audiveris seul est renvoyé.

Le résultat brut d'Audiveris est lui-même amélioré :
- **Photos** : l'image est redressée selon l'appareil photo et mise en niveaux de gris, puis le fond est divisé par sa version floutée, ce qui retire ombres et dégradés de lumière.
- **Partitions trop petites** (interligne sous 16 pixels) : deuxième passage, avec l'image agrandie ou le PDF relu à une résolution plus haute. Sans ça, Audiveris refusait les images en basse résolution.
- **Textes** (tempo, accords, paroles, noms d'instruments) : lus avec les données Tesseract complètes. Les paquets Ubuntu ne contiennent pas le moteur « legacy » utilisé par Audiveris.
- **`fusion.py`** recolle un instrument qu'Audiveris a coupé en plusieurs parties, ce qui arrive quand son nom change d'une ligne à l'autre (« Violon » puis « Vl. »).

Sur un banc d'essai de 21 fichiers (PDF, scans à 300 dpi, images à 110 dpi, fausses photos), la part de notes justes passe de 75 % (Audiveris brut) à 93 % (Audiveris amélioré), puis à 99,8 % avec homr + Audiveris. Sur des photos difficiles (perspective, pénombre), Audiveris seul tombe à 17 %, contre 95 % avec homr.
