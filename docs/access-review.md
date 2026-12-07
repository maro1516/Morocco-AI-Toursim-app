# Revue des accès : comptes, rôles, menus (MSJ-364, MSJ-365)

Revue du code de `main` au 05/12/2026. Source de vérité désormais :
`iac/access/policy.json`.

## MSJ-364 — Inventaire des comptes, groupes et mapping des rôles

Il n'y a pas d'annuaire LDAP. L'identité repose sur :

| Couche | Où | Comptes |
|---|---|---|
| Django (`backend/`) | `auth_user` + `api_profile.role` | vrais comptes, mot de passe ou Google OAuth |
| Express (`server.ts`, image Docker de prod) | aucun stockage | **auth factice** : tout login réussit |
| Firestore (`firestore.rules`) | collection `users` | rôle lu dans le document |

Rôles (11) et groupes définis dans la policy :

| Rôle | Groupe | Statut | Privilégié |
|---|---|---|---|
| admin | grp_admin | actif | oui |
| user | grp_traveler | actif | non |
| artisan, hotel_manager, agency_manager, trip_planner | grp_partner | actif | non |
| travel_manager, finance_manager | grp_corporate_mgr | actif | oui |
| employee | grp_corporate | actif | non |
| editor, viewer | grp_unused | **obsolète** (utilisés nulle part) | non |

Constats :

1. **Critique** — `server.ts` : `/api/auth/login` renvoyait `role: "admin"` pour
   n'importe quel identifiant, sans mot de passe. Corrigé : rôle par défaut non
   privilégié.
2. **Critique** — `/api/auth/register` (Django et Express) acceptait le rôle
   envoyé par le client : n'importe qui pouvait s'inscrire admin. Corrigé.
3. **Critique** — `PATCH /api/auth/profile/` laissait l'utilisateur changer son
   propre `role`. Corrigé (`role` en lecture seule).
4. Pas de liste d'admins : désormais `ACCESS_ADMIN_EMAILS` (secret) +
   `sync_access`. Une seule personne admin à ce jour.
5. Comptes partagés : la démo de `server.ts` donne le même id `"1"` à tous les
   logins. Comptes inactifs : listés par `sync_access` (> 90 jours).
6. Incohérence : Firestore impose `employee` à la création, Django `user`.
   À aligner (choix produit).
7. `editor` et `viewer` sont à retirer de `types.ts` une fois la PR validée.

## MSJ-365 — Menus et écrans par rôle (vérification avant prod)

| Écran | Avant | Après |
|---|---|---|
| 16 écrans publics (Explore … Dashboard) | tous | tous (inchangé) |
| Admin / Management | menu filtré, **écran non protégé** | admin + rôles partenaires et travel_manager, écran bloqué sinon |
| Audit | menu admin, **écran non protégé** | admin uniquement, écran bloqué sinon |
| Onglets Admin `users`, `disputes` | admin | admin (depuis la policy) |
| View as / gestion des rôles | proposait 11 rôles | 9 rôles actifs |

Le menu était caché mais l'écran restait affichable en changeant l'état local.
`App.tsx` vérifie maintenant la policy avant d'afficher l'écran et revient sur
Explore si l'accès est refusé.

API (backend Django) :

| Constat | Correction |
|---|---|
| Permission par défaut `AllowAny` | `IsAuthenticated` (refus par défaut) |
| `stalls` : création/modif/suppression anonymes | lecture publique, écriture admin |
| `db/populate` public | admin uniquement |
| `audit-logs` modifiables et supprimables | journal en ajout seul (PUT/PATCH/DELETE = 405) |

## Reste à faire avant la mise en production

- Le rôle et le token du frontend vivent dans `localStorage` : un utilisateur
  peut afficher les menus d'un autre rôle. Acceptable seulement si **toutes**
  les données passent par le backend Django ; or l'image Docker sert
  `server.ts` (auth factice, données en mémoire). Brancher le frontend sur Django
  ou sur Firebase Auth avant la prod.
- `backend/tour_backend` (settings actif de `manage.py`) n'a ni `urls.py` ni
  `wsgi.py`, et `backend/api/migrations` est vide : le backend Django ne
  démarre pas tel quel.
- `company_id` reste modifiable par l'utilisateur via le profil : il peut lire
  les politiques voyage d'une autre entreprise. À passer en lecture seule si
  l'onboarding ne s'en sert pas.
- Fintech (Spend, Cards, Wallet, VAT, Team, Policy) visibles par les visiteurs
  non connectés : à restreindre si ce ne sont plus des démos (changer
  `audience` dans la policy).
