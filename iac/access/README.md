# Accès en tant que code (MSJ-366)

`policy.json` est la **source unique de vérité** des rôles, groupes, menus, écrans
et droits API. Le frontend (`config/accessPolicy.ts`), le serveur Express
(`server.ts`) et le backend Django (`backend/api/access.py`) lisent ce fichier.

> Il n'existe pas d'annuaire LDAP dans l'application : l'« annuaire » est la table
> Django `auth_user` + `api_profile.role` (et la collection Firestore `users`).
> Ce dossier joue le rôle de la config LDAP : groupes, mapping rôle → groupe,
> politiques d'accès.

## Règles

- Les comptes admin ne sont **jamais** dans le dépôt. Ils viennent du secret
  `ACCESS_ADMIN_EMAILS` (liste séparée par des virgules). Seul l'admin modifie
  ce secret.
- Toute modification de `policy.json` passe par une PR. La CI
  (`.github/workflows/access-policy.yml`) lance `validate.py` et les tests.
- Rôle par défaut à l'inscription : `defaults.self_register_role` (non
  privilégié, vérifié par `validate.py`). Le rôle envoyé par le client est ignoré.
- Fichier introuvable = refus par défaut (fail closed).

## Reconstruire / réconcilier l'annuaire

```bash
cd backend
ACCESS_ADMIN_EMAILS=... python manage.py sync_access          # plan (dry run) + inventaire
ACCESS_ADMIN_EMAILS=... python manage.py sync_access --apply  # applique
```

La commande est idempotente : elle crée les groupes Django, place chaque
utilisateur dans le groupe de son rôle, promeut les comptes de
`ACCESS_ADMIN_EMAILS`, rétrograde tout autre admin, et liste les comptes
inactifs (`stale_account_days`), les rôles obsolètes et les staff/superusers
Django hors liste.

## Valider localement

```bash
python3 iac/access/validate.py
npx vitest run test/accessPolicy.test.ts
```
