# Synchronisation entre appareils

Le bouton « 👤 Compte » de l'app (`compte.js`) synchronise les données entre le téléphone, la tablette et l'ordinateur :
- les partitions, avec leurs fichiers, leurs annotations et leurs réglages de lecture ;
- le journal, les tempos, les résultats des exercices et les prises ;
- les réglages : métronome, accordeur, instrument, objectifs, quiz.

L'affichage de la liseuse et la latence du micro restent propres à chaque appareil.

- `src/index.js` est un Worker Cloudflare de l'offre gratuite. Chaque compte est un Durable Object (stockage SQLite) qui garde les éléments et les fichiers, découpés en morceaux de 1,5 Mo.
- Le mot de passe ne quitte jamais l'appareil : l'app en dérive une clé (PBKDF2, 150 000 tours), que le serveur sale et hache. Après 10 essais ratés, le compte est bloqué une heure.
- En cas de conflit, la version modifiée le plus récemment l'emporte. Les suppressions sont synchronisées.

Déploiement : `npx wrangler deploy` dans ce dossier, avec Wrangler installé dans `../omr`.
