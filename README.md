# TIVI5 — Les 5 essentiels

## Maintenance
- `index.html` est la page source. Après toute modification, exécuter `python scripts/sync_routes.py` pour synchroniser les trois autres entrées statiques. Le contrôle CI refuse les divergences.
- `editions-v164.js` est la source éditoriale active, malgré son nom historique. Studio et les notifications l'utilisent.
- `poll-deck.js` et `poll-deck.css` contiennent les animations validées sur mobile et ordinateur. Ne pas réintroduire d'animations CSS concurrentes sur mobile.
- Les portraits d'articles sont générés par `scripts/prepare_portraits.py` ; conserver les images des éditions archivées.
- Les visuels Instagram historiques et les fichiers obsolètes supprimés en V27 restent récupérables dans `backup/v26-stable`.
- Ne jamais renommer le service worker ni changer son scope sans migration des abonnements push.
- Les tests GitHub Actions contrôlent la syntaxe, les séries, la structure éditoriale et les routes ; ils ne remplacent pas un test réel Safari/iPhone.
