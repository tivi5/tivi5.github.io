# Alerte info — présentation V161

Dans Studio > Alerte info : Grand format (comportement historique) ou Suivi compact (titre, heure et accès à l'article, deux étages de widgets). Les changements sont indépendants du contenu et des notifications. Le réglage Firestore est lié à l'identifiant de l'alerte ; une nouvelle alerte revient en grand format. Aucun document initial à créer.

## Règle Firestore à ajouter dans `match /databases/{database}/documents`

```
match /breakingPresentation/{configId} {
  allow get: if configId == 'current';
  allow list, delete: if false;

  allow create, update: if configId == 'current'
    && isStudioAdmin()
    && request.resource.data.keys().hasAll(['alertId', 'mode', 'updatedAt'])
    && request.resource.data.keys().hasOnly(['alertId', 'mode', 'updatedAt'])
    && request.resource.data.alertId is string
    && request.resource.data.alertId.matches('^[a-f0-9-]{36}$')
    && request.resource.data.mode in ['full', 'compact']
    && request.resource.data.updatedAt == request.time
    && get(/databases/$(database)/documents/breakingNews/current).data.active == true
    && get(/databases/$(database)/documents/breakingNews/current).data.id == request.resource.data.alertId;
}
```

Conserver les règles existantes, en particulier `breakingNews/current`. Sans cette règle, le format historique reste disponible et Studio signale le réglage indisponible. Le document est créé au premier changement de présentation par un administrateur vérifié. Aucun abonnement de notification, publication d'article ou permission existante modifiés.
