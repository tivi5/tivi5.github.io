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

## Gels de série (V99)
- Aucun changement des documents Firebase : l'historique readingProgress reste la source de vérité. Les gels sont recalculés à partir des lectures, de la politique éditoriale et du catalogue, déterministement sur tous les appareils.
- series-freeze.json : startDate, autoMissing, maxBalance (1–3), milestones (jours réellement terminés), collective (dates protégées), gifts (date et count, reçus par les comptes existants). Un gel collectif prime sur un gel personnel. Le jour en cours n'est jamais consommé et un gel n'incrémente pas le compteur de lecture ou la série. Les dates antérieures au startDate sont inchangées.
- Le catalogue des éditions doit rester complet pour la protection automatique. Avant le futur découpage mensuel, remplacer la source de vérification par un index exhaustif des dates publiées ; ne jamais déduire une absence depuis les seules éditions récentes.
- Studio permet de préparer une configuration et de la publier par GitHub avec les droits du propriétaire, sans modifier les règles Firebase. Ne pas mettre d’identifiants ou données personnelles dans ce fichier public. Les gels individuels offerts manuellement et le bouton de publication directe dans Studio nécessitent une nouvelle règle Firestore admin et une vérification serveur.
- Ne pas supprimer les cadeaux ou dates historiquement appliqués, sauf correction éditoriale explicite. Les règles sont recalculées depuis l'historique ; modifier le passé peut réparer ou modifier des séries. Aucun envoi de notification automatique de cadeau.


## Studio V12 — tableau de bord et comptes
- Le tableau de bord affiche les données déjà collectées dans `studioMetrics` et indique les valeurs indisponibles par un tiret. Les horaires sont des objectifs, pas des exécutions confirmées.
- `backend/studio-metrics.py` collecte les profils Firestore et, si autorisé, les nombres Authentication (dont comptes sans profil). Aucun email, UID ou secret n'est exporté dans les statistiques. Le compte de service peut nécessiter uniquement `firebaseauth.users.get` pour Authentication ; ne pas lui attribuer de droits d'écriture Auth. Le collecteur existant s'exécute lors du workflow de notifications.
- Pour activer la liste des profils et les cadeaux directs, ajouter les règles de `backend/studio-v12-firestore-rules.txt` **dans** les règles de production existantes ; ne pas remplacer les autres règles. Vérifier les accès admin/non-admin avant publication. La liste est paginée et les profils ne sont pas assimilés aux comptes Auth.
- Les cadeaux directs sont ajoutés par transaction dans `studioFreeze/global` ou `readerFreeze/{uid}`, sans modifier les historiques. Les lecteurs vérifiés lisent uniquement la configuration globale et leur document personnel. Les données restent en mémoire de session, sans identifiant public. La configuration statique historique reste applicable ; les mêmes dates de cadeaux statiques et directs se cumulent jusqu'au plafond du stock. Les dates antérieures ne sont pas modifiables depuis Studio V12 ; pas d'envoi push automatique. Un seul cadeau direct par date et par cible. Les comptes existants le jour du cadeau sont éligibles, selon le jour civil de Paris. Préserver les documents historiques ; aucun cadeau n'est accordé lors de la mise à jour.


## Booster 3D V105 — édition quotidienne et édition spéciale
- Le fichier `booster-foil.js` remplace exclusivement le rendu visuel du sachet. Le code historique conserve le contrôle des gestes, de la déchirure, de la révélation des cartes, du suivi de lecture et des séries. En cas d'échec WebGL, le sachet HTML/CSS historique reste utilisable.
- Les textures sont produites à partir du graphisme et du contenu de l'édition affichée (logo, typographie, anneaux, date, recto et verso). Les faces sont reliées par quatre soudures ; les reflets et plis sont calculés localement, sans dépendance distante.
- **Édition spéciale réelle :** sur l'objet de l'édition dans `editions-v164.js`, définir `"special": true` (ou `"kind": "special"`). Le booster sélectionne automatiquement le graphisme rose et le libellé « édition spéciale ». Une édition normale contenant une carte de catégorie `special` ne devient pas automatiquement une édition spéciale. Ne pas utiliser le bouton de simulation Studio pour publier une édition réelle.
- Cette métadonnée ne déclenche pas de notification supplémentaire et ne change ni la date, ni le nombre de cartes, ni l'éligibilité des éditions, ni les conditions de publication. Les workflows de rédaction et de notification existants restent en place.
