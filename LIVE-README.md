# TIVI5 Live 2.0 — laboratoire privé V157

## Accès
- Le lecteur conserve le verrou Firebase : compte propriétaire vérifié et claim Studio, **mode test**. Le nouveau module Studio est réservé au même propriétaire.
- Studio > TIVI5 Live > Control. Ouvrir le lecteur dans un autre onglet du même navigateur et activer le mode test. Le conducteur synchronise localement les deux onglets. Pas de synchronisation distante, pas de nouveau droit Firestore. Le dépôt public contient uniquement code et métadonnées publiques, pas de commandes saisies.
- L'état affiché dans Studio est une prévision si aucun lecteur réel ne transmet sa télémétrie locale récente.

## Moteur
Heure de Paris (été/hiver), 6 h–minuit. Titres chaque heure/demi-heure, journal graphique d'après l'édition publiée, veille institutionnelle, dossier, agenda. Priorité : arrêt / spéciale manuelle > direct confirmé > alerte active (si relais autorisé) > journal / conducteur. Un direct actif n'est pas interrompu par les titres ni une nouvelle alerte. Le lecteur ne bascule qu'après lecture effective de l'embed. Si échec, chargement prolongé ou fin, journal de continuité. Consentement préalable à l'ouverture du lecteur YouTube. Son initial coupé ; commandes natives du diffuseur. Pas de retransmission de fichier, ni masque sur les contrôles du lecteur externe.

## Control
Commandes en français, toujours confirmées : « spéciale : titre | texte », « bandeau : texte », « lance le journal », « retour en automatique », « ferme l'antenne », « état de l'antenne ». Ajout d'un direct par son lien YouTube autorisé, début/fin en heure de Paris et source explicite ; confirmation manuelle du signal, fin ou retrait. Les commandes locales ne déclenchent ni notification ni écriture éditoriale. Pas de prompt distant. Modèle natif Chrome facultatif (si disponible sur cet appareil, téléchargement possible) pour comprendre des formulations supplémentaires. Le modèle ne décide pas seul de la rédaction ou des bascules.

## Veille
Workflow GitHub Actions `live-watch.yml` aux minutes 12 et 42 (délais GitHub possibles), uniquement de 6 h à minuit à Paris, sauf lancement manuel ou premier déploiement. Trois fils RSS institutionnels documentés : communiqués Assemblée nationale, communiqués Sénat, vidéos Sénat. Seuls titres, liens, dates et noms de source sont conservés ; pas de reprise de texte intégral, pas de fausse confirmation éditoriale. Les titres expirent après 48 h. Sans clé, le journal et les directs manuels fonctionnent. Pour la découverte **et** confirmation vidéo automatiques, activer YouTube Data API dans un projet Google Cloud avec son quota gratuit, puis définir le secret Actions `YOUTUBE_DATA_API_KEY` (ne jamais le mettre dans le code ou dans le navigateur). Le scanner utilise les chaînes officielles Assemblée nationale et Sénat, recherche live/upcoming au plus toutes les ~2 h et revérifie les identifiants connus à chaque collecte. Aucun faux direct sur une simple heure prévue : il faut actualStartTime, état live et intégration autorisée. Une confirmation expire après 45 minutes si aucun lecteur n'est déjà sur le flux. La collecte reste distincte de l'automatisation des 5 essentiels, et ne modifie que live-data.json si nécessaire. Le lecteur consulte ce fichier public directement sur GitHub (avec repli sur la version Pages), même si un commit automatique ne reconstruit pas Pages.
Le quota YouTube et les limites GitHub sont distincts du quota ChatGPT/Codex. Aucun serveur payant ni appel LLM cloud. La veille généraliste, la synchronisation distante, les directs propres à TIVI5, les tests de flux réels et la réalisation audiovisuelle plus complète restent à développer.

## Tests
`node tests/live-engine.mjs`, `python3 tests/live-watch.py`, `python scripts/sync_routes.py --check`. Les scénarios sont synthétiques, aucune notification ni diffusion réelle.

### V158 — antenne privée
Le conducteur, le widget privé et Control utilisent le même moteur de programmation (heure de Paris). Les commandes locales peuvent se combiner avec « puis » ; aucune action éditoriale n'est exécutée sans confirmation. Le modèle de langue du navigateur est optionnel, non partagé entre appareils ; le moteur de règles fonctionne sans lui. Les ordres manuels restent propres au profil navigateur. Pendant un signal principal réellement actif, un second signal confirmé peut apparaître en colonne, sans son. La rivière associe à chaque titre sa source ; une alerte publiée est mise en évidence. Le journal reste visible pendant les tentatives de connexion. Le player ne lance pas de jingle au chargement, en sortie de pause ni à l'ouverture de l'antenne. Les flux externes restent soumis aux droits d'intégration et au consentement du lecteur.

### V159 — Control et ticker originel
Le ticker V5.16 est désormais l'unique rivière (rotation par défaut 10 secondes, réglable de 3 à 60). Le bandeau, le ticker et l'horloge de la régie restent actifs pendant le direct, sans couvrir les commandes du lecteur externe. Un rendez-vous manuel arrivé à son heure lance une tentative, même sans confirmation éditoriale ; YouTube ne se charge qu'après autorisation explicite, mémorisée et révocable. Un signal déclaré prêt via Control déclenche une nouvelle tentative et n'est annoncé à l'antenne qu'après lecture. Control reçoit l'état réellement observé sur le même navigateur et peut expliquer les erreurs. Le modèle de langue local, lorsqu'il est disponible, reçoit le contexte du conducteur, ses éléments d'habillage et les derniers échanges ; les actions proposées sont strictement validées et confirmées. La solution sans modèle reste un moteur contextuel, pas une IA générative générale.

### V160 — conversation locale et continuité
Control dissocie les commandes validées, la recherche dans les contenus disponibles (alerte publiée, éditions des sept derniers jours, RSS récents) et le dialogue libre. La spéciale thématique est construite avec les titres et sources retrouvés, sans fabriquer de nouveaux faits ni de flux. Les requêtes éditoriales ne constituent pas une recherche web en temps réel. La veille inclut aussi France 24, RFI et Le Monde, selon la disponibilité de leurs RSS. Le modèle portable Qwen2.5 0.5B Instruct (ONNX q8, Transformers.js, WASM) est proposé en téléchargement opt-in sur chaque appareil ; environ 550 Mo et mémoire disponible nécessaires. Le téléchargement externe et la compatibilité effective iOS/Android ne sont pas garantis. Le modèle ne transmet pas les messages à une API de génération. Le moteur de commandes reste disponible sans modèle ; aucune synchronisation distante de la régie n'est introduite. Le lecteur conserve son iframe si l'application est mise en arrière-plan, garde en mémoire un retour à l'onglet Live pendant deux minutes et ne montre jamais le journal derrière le signal actif. Le ticker d'origine utilise un cartouche framboise pour les alertes, un fond bleu nuit, le texte défilant si nécessaire et le nom de la source. Aucun changement de publication quotidienne, de notifications ni de droits Firebase.

## V165 — Milo
Le compagnon de régie remplace Control dans Studio. Le moteur de conduite reste indépendant du modèle de langage : commandes préparées, vérifiées et confirmées, diagnostic de veille et de lecture réelle, mascotte et conversation contextualisée. Le modèle natif reste facultatif et le petit modèle portable est expérimental. Gemini n'est pas intégré. La veille RSS continue sur 24 h, avec un horodatage de passage même sans changement de titres et la protection de la publication matinale. La découverte des directs YouTube dépend toujours de la configuration de la clé dédiée et de la disponibilité des sources.

Synchronisation privée : ajouter ce bloc à l'intérieur de `match /databases/{database}/documents` des règles Firestore existantes, avant le refus final. Aucun accès public. Le premier ordre confirmé initialise le conducteur partagé si le document n'existe pas. Les commandes concurrentes sont refusées si la révision a changé. Sans autorisation, le mode local reste utilisable.
```
match /liveRegie/{id} {
  function regieOwner() {
    return isStudioAdmin()
      && request.auth.token.email == 'paulallouis10@gmail.com';
  }
  allow get: if id == 'current' && regieOwner();
  allow list, delete: if false;
  allow create, update: if id == 'current' && regieOwner()
    && request.resource.data.keys().hasOnly(['state', 'updatedAt'])
    && request.resource.data.keys().hasAll(['state', 'updatedAt'])
    && request.resource.data.state is string
    && request.resource.data.state.size() <= 90000
    && request.resource.data.updatedAt == request.time;
}
```

## V166 — Cerveau Mistral partagé
Le modèle retenu est `ministral-3:3b` d'Ollama (environ 3 Go, Apache 2.0). Le Lenovo exécute le modèle ; la page privée **Milo → Connecter le Lenovo** relie Ollama à Firebase sans ouvrir de port réseau. Le lanceur Windows `studio/demarrer-milo.cmd` utilise exclusivement 127.0.0.1:11435, une origine CORS précise, un seul modèle à la fois et le mode local sans cloud. Il propose l'installation officielle d'Ollama si nécessaire et télécharge le modèle. La connexion est annoncée seulement après une réponse réelle du modèle. La page doit rester ouverte et l'ordinateur allumé. Le premier démarrage nécessite l'accord de Windows et du navigateur pour l'accès local ; les performances sur GTX 1650 / 8 Go restent à mesurer.

Ajouter le bloc de `studio/milo-brain.rules.txt` aux règles Firestore existantes. Ne pas modifier le bloc liveRegie. La boîte aux lettres est privée, avec une seule requête simultanée, un délai maximal, contrôle de l'hôte et confirmation humaine avant commande. Le modèle ne possède pas de droits de publication. Les informations de veille et les commandes déterministes restent utilisables sans Mistral. Le chat est encore contextualisé par appareil ; il ne possède pas d'historique partagé persistant. Aucun compte Mistral, API payante ou abonnement n'est utilisé.


## V176 — habillage et lecture d'antenne

Le lecteur privé conserve un habillage fixe de référence 1920 × 1080, mis à l'échelle sans remonter le document d'habillage lors du plein écran. Les règles `antenna=1` s'appliquent uniquement au lecteur intégré ; OBS garde le document historique. Le journal graphique n'est pas une vidéo encodée : la sélection à la souris est neutralisée sur la scène, sans prétendre empêcher la consultation des données accessibles au navigateur. Les fenêtres YouTube demandent les paramètres officiels `controls=0`, `fs=0`, `disablekb=1` ; marques/publicités obligatoires restent intactes. L'activation du son dépend du navigateur et d'un geste du spectateur. Les musiques fournies par Paul sont compressées, non réhébergées depuis un tiers : 30 s, longue et extrait court de transition. Les séquences À suivre sont déterministes, désactivables via le réglage promo, et cèdent la priorité aux directs et éditions spéciales. Tests Node : `node tests/live-v176.mjs`, `node tests/live-ui.mjs`, `node tests/live-engine.mjs`, `node tests/milo-v175.mjs`, `node tests/un-player-175.mjs` (simulations, pas des tests matériels iOS). Le délai GitHub Actions et le démarrage effectif du lecteur ONU dans Safari nécessitent encore un test réel ; aucune clé ni réglage Firebase modifié.

## V177 — retour à l’habillage original et Carrefour

Comparaison directe avec le fichier habillage du 29 novembre transmis par Paul. Les styles V176 du bandeau, de l’horloge et des éléments de régie sont retirés ; le pont statique sécurisé et la rivière améliorée sont conservés. Le défilement couvre toute la voie de texte, au-delà du cartouche L’ACTU. Plein écran dimensionné explicitement sur le viewport, sans grille intrinsèque. Tests musicaux locaux : transition, à suivre, Carrefour, arrêt. Le Carrefour dispose d’une identité distincte à partir de 21 h hors samedi, d’une ouverture de 30 secondes et d’un journal graphique ; les interviews et les archives du samedi ne sont pas encore programmées. `/live/preview.html` est un aperçu fictif isolé, sans écriture de régie, sans lecture des flux ni télémétrie. Tests `node tests/live-v177.mjs`.
