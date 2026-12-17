# TIVI5 — Les 5 essentiels

## Maintenance
- `index.html` est la page source. Après toute modification, exécuter `python scripts/sync_routes.py` pour synchroniser toutes les autres entrées statiques. Le contrôle CI refuse les divergences.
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

## Vérifications présidentielles
Route /presidentielle/verifications/ ; contrôle Studio checks, inchangé. Données dans checks-data.js, tableau window.TIVI5_CHECKS. Aucun exemple fictif en production. Une entrée : id stable, date (AAAA-MM-JJ), title, claim (citation exacte ou reformulation explicitement identifiée), speaker, claimDate, claimSource {label,url}, verdict (vrai, a-nuancer, trompeur, faux, inverifiable), context, analysis, limits, sources [{label,date,url}] (au moins deux documents distincts), key facultative {value,context}, updatedAt et correction si corrigée. Vérifier la déclaration originale et les preuves primaires, préciser périmètre et dates, distinguer opinion et fait, ne pas inventer un verdict, appliquer les mêmes critères à toutes les formations. Aucun quota. Préserver les anciennes entrées et dater les corrections. Test : node tests/checks-editorial.cjs. Les données statiques restent techniquement publiques même quand la fonctionnalité est en mode privé.

Visuels : pour chaque nouvelle vérification, renseigner si disponible `image` (URL HTTPS directe, photo pertinente vérifiée et réutilisable) et `imageCredit {author,license,caption,url,licenseUrl}`. La légende précise si la photo est une archive ou une illustration ; ne jamais présenter une image d'archive comme contemporaine de la déclaration. En l’absence de photo correctement licenciée, omettre les deux champs : le rendu conserve une couverture graphique. Sur mobile, le lecteur découpe automatiquement les contenus en couverture, déclaration, contexte/chiffre clé, verdict, limites et sources (défilement vertical par écran), sans modifier le contenu éditorial. Sur ordinateur, les mêmes blocs forment un article continu. Les données sont revalidées à l’ouverture pour éviter les caches périmés.
