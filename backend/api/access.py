"""Policy-as-code access layer (MSJ-366).

Loads iac/access/policy.json, the single source of truth for roles, groups,
screens and API rights. If the file cannot be found the module fails closed:
no role-gated endpoint is reachable and self-registration yields the default
non-privileged role.

Admin accounts are NOT stored in the policy file. They come from the
ACCESS_ADMIN_EMAILS environment variable (comma-separated), so the repository
never contains who the admins are.
"""
import json
import logging
import os
from functools import lru_cache
from pathlib import Path

from rest_framework.permissions import BasePermission, SAFE_METHODS

logger = logging.getLogger(__name__)

_FALLBACK_ROLE = 'user'


def _candidate_paths():
    env = os.getenv('ACCESS_POLICY_PATH')
    if env:
        yield Path(env)
    here = Path(__file__).resolve()
    # Repo checkout: <repo>/backend/api/access.py -> <repo>/iac/access/policy.json
    yield here.parents[2] / 'iac' / 'access' / 'policy.json'
    # Container: docker-compose mounts ./iac at /app/iac
    yield here.parents[1] / 'iac' / 'access' / 'policy.json'


@lru_cache(maxsize=1)
def load_policy():
    for path in _candidate_paths():
        if path.is_file():
            with path.open(encoding='utf-8') as fh:
                return json.load(fh)
    logger.error('Access policy not found; failing closed (no role-gated access).')
    return {'roles': {}, 'defaults': {}, 'api': {}, 'screens': {}}


def known_roles():
    return set(load_policy().get('roles', {}).keys())


def default_role(key='self_register_role'):
    role = load_policy().get('defaults', {}).get(key, _FALLBACK_ROLE)
    roles = load_policy().get('roles', {})
    if roles.get(role, {}).get('privileged'):
        # Never let a misconfigured default hand out a privileged role.
        return _FALLBACK_ROLE
    return role


def admin_emails():
    raw = os.getenv('ACCESS_ADMIN_EMAILS', '')
    return {e.strip().lower() for e in raw.split(',') if e.strip()}


def role_of(user):
    if not user or not getattr(user, 'is_authenticated', False):
        return None
    profile = getattr(user, 'profile', None)
    return getattr(profile, 'role', None)


def api_roles(endpoint):
    rule = load_policy().get('api', {}).get(endpoint, {})
    if rule.get('access') == 'roles':
        return set(rule.get('roles', []))
    return set(rule.get('write_roles', []))


def has_any_role(user, roles):
    role = role_of(user)
    return role is not None and role in roles and role in known_roles()


class PolicyRolePermission(BasePermission):
    """Allow only the roles listed in policy.json for `policy_endpoint`."""

    def has_permission(self, request, view):
        endpoint = getattr(view, 'policy_endpoint', None)
        if not endpoint:
            return False
        return has_any_role(request.user, api_roles(endpoint))


class PublicReadPolicyWrite(BasePermission):
    """Anyone may read; writes need a role from the endpoint's write_roles."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        endpoint = getattr(view, 'policy_endpoint', None)
        return bool(endpoint) and has_any_role(request.user, api_roles(endpoint))


def roles_for(endpoint):
    """Function-view helper: a permission class bound to one endpoint."""

    class _Bound(PolicyRolePermission):
        def has_permission(self, request, view):
            return has_any_role(request.user, api_roles(endpoint))

    _Bound.__name__ = f'PolicyRole_{endpoint.replace("/", "_")}'
    return _Bound
