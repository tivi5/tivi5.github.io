# Alerte info — photo facultative V162

Ajoute ce bloc dans les règles Firestore, au même niveau que breakingNews, avant la sécurité par défaut. Ne remplace aucune règle existante. Aucun document à créer manuellement. Sans cette règle, le site garde son alerte sans photo et Studio indique que la photo est indisponible.

```
match /breakingIllustration/{configId} {
  allow get: if configId == 'current';
  allow list: if false;

  allow create, update: if configId == 'current'
    && isStudioAdmin()
    && request.resource.data.keys().hasAll(['alertId', 'image', 'credit', 'updatedAt'])
    && request.resource.data.keys().hasOnly(['alertId', 'image', 'credit', 'updatedAt'])
    && request.resource.data.alertId is string
    && request.resource.data.alertId.matches('^[a-f0-9-]{36}$')
    && request.resource.data.image is string
    && request.resource.data.image.size() <= 240000
    && request.resource.data.image.matches('^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')
    && request.resource.data.credit is string
    && request.resource.data.credit.size() > 0
    && request.resource.data.credit.size() <= 180
    && request.resource.data.updatedAt == request.time
    && get(/databases/$(database)/documents/breakingNews/current).data.active == true
    && get(/databases/$(database)/documents/breakingNews/current).data.id == request.resource.data.alertId;

  allow delete: if configId == 'current' && isStudioAdmin();
}
```

Studio > Alerte info > Photo de couverture. Publier d'abord l'alerte, choisir une photo, saisir le crédit, puis Publier la photo. La photo est un document public séparé, lié à l'identifiant de l'alerte : aucune modification éditoriale ni notification. Une nouvelle alerte ne reprend pas l'ancienne photo. Le document unique est écrasé par chaque nouvelle illustration ; Retirer la photo le supprime. La compression JPEG dans le navigateur vise 240 000 caractères maximum (environ 176 Ko de données JPEG), sans métadonnées EXIF originales. Pas de service Storage supplémentaire. Les lectures restent soumises au quota Firestore existant.
