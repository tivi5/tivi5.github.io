# TIVI5 — Les 5 essentiels

## Maintenance
- `index.html` est la page source. Après toute modification, exécuter `python scripts/sync_routes.py` pour synchroniser les cinq autres entrées statiques. Le contrôle CI refuse les divergences.
- `editions-v164.js` est la source éditoriale active, malgré son nom historique. Studio et les notifications l'utilisent.
- `poll-deck.js` et `poll-deck.css` contiennent les animations validées sur mobile et ordinateur. Ne pas réintroduire d'animations CSS concurrentes sur mobile.
- Les portraits d'articles sont générés par `scripts/prepare_portraits.py` ; conserver les images des éditions archivées.
- Les visuels Instagram historiques et les fichiers obsolètes supprimés en V27 restent récupérables dans `backup/v26-stable`.
- Ne jamais renommer le service worker ni changer son scope sans migration des abonnements push.
- Les tests GitHub Actions contrôlent la syntaxe, les séries, la structure éditoriale et les routes ; ils ne remplacent pas un test réel Safari/iPhone.

## Campagne présidentielle
- `campaign.js` et `campaign.css` affichent une sélection des éditions déjà publiées. Les articles politiques explicitement liés à la présidentielle sont sélectionnés par titre, ou par le marqueur éditorial `campaign: true`. Les sources et crédits sont conservés. Le contrôle de visibilité Studio (`campaign`) reste applicable.
- Audit V76 : les noms historiques des modules actifs, les portraits des archives et les cinq entrées HTML synchronisées sont conservés. Les deux doublons binaires constatés dans `media/` sont conservés pour ne pas casser des liens historiques ou des corrections Firebase externes au dépôt. Git déduplique déjà les blobs identiques.

La campagne dispose de sa route `/presidentielle/campagne/` (synchronisée par `scripts/sync_routes.py`). Les articles sont lus dans la page, avec un identifiant dans la query string, sans dialogue modal ni modification des séries.
