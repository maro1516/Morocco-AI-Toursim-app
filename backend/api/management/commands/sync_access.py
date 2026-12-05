"""Reconcile the live user directory with iac/access/policy.json (MSJ-366).

    python manage.py sync_access            # dry run: prints the plan + inventory
    python manage.py sync_access --apply    # applies the plan

What it does, idempotently:
  * creates one Django Group per policy group (grp_admin, grp_partner, ...);
  * puts every user in exactly the group of their profile role;
  * promotes the accounts listed in ACCESS_ADMIN_EMAILS to role "admin";
  * demotes any other "admin" to the default role (least privilege);
  * maps unknown roles to defaults.unknown_role_fallback;
  * reports deprecated roles, stale accounts and Django staff/superusers.
"""
from datetime import timedelta

from django.contrib.auth.models import Group, User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from api.access import admin_emails, load_policy
from api.models import Profile


class Command(BaseCommand):
    help = 'Reconcile users, roles and groups with iac/access/policy.json'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true', help='Apply changes (default: dry run)')

    def handle(self, *args, **opts):
        policy = load_policy()
        roles = policy.get('roles', {})
        if not roles:
            self.stderr.write('Policy not found or empty: refusing to touch the directory.')
            return
        defaults = policy.get('defaults', {})
        fallback = defaults.get('unknown_role_fallback', 'user')
        stale_days = int(defaults.get('stale_account_days', 90))
        admins = admin_emails()
        apply = opts['apply']
        plan, report = [], []

        if not admins:
            self.stderr.write('ACCESS_ADMIN_EMAILS is empty: no account will be kept as admin. Aborting.')
            return

        wanted_groups = sorted({r['group'] for r in roles.values()})
        existing = set(Group.objects.filter(name__in=wanted_groups).values_list('name', flat=True))
        for g in wanted_groups:
            if g not in existing:
                plan.append(f'create group {g}')

        cutoff = timezone.now() - timedelta(days=stale_days)
        for user in User.objects.all().select_related('profile').order_by('id'):
            profile = getattr(user, 'profile', None)
            current = profile.role if profile else None
            email = (user.email or '').lower()

            if email in admins:
                target = 'admin'
            elif current == 'admin':
                target = defaults.get('self_register_role', 'user')
            elif current not in roles:
                target = fallback
            else:
                target = current

            if target != current:
                plan.append(f'user #{user.id}: role {current!r} -> {target!r}')
            group = roles[target]['group']
            current_groups = set(user.groups.values_list('name', flat=True)) & set(wanted_groups)
            if current_groups != {group}:
                plan.append(f'user #{user.id}: groups {sorted(current_groups)} -> [{group!r}]')

            if roles.get(target, {}).get('status') == 'deprecated':
                report.append(f'user #{user.id}: deprecated role {target!r}')
            if user.last_login is None or user.last_login < cutoff:
                report.append(f'user #{user.id}: stale (last login {user.last_login or "never"})')
            if (user.is_staff or user.is_superuser) and email not in admins:
                report.append(f'user #{user.id}: Django staff/superuser but not in ACCESS_ADMIN_EMAILS')

            if apply:
                with transaction.atomic():
                    if profile is None:
                        profile = Profile.objects.create(user=user, role=target)
                    elif target != current:
                        profile.role = target
                        profile.save(update_fields=['role'])
                    for g in wanted_groups:
                        Group.objects.get_or_create(name=g)
                    keep = [g for g in user.groups.all() if g.name not in wanted_groups]
                    user.groups.set(keep + [Group.objects.get(name=group)])

        self.stdout.write(('APPLY' if apply else 'DRY RUN') + f' - {len(plan)} change(s)')
        for line in plan:
            self.stdout.write('  ' + line)
        self.stdout.write(f'Inventory findings: {len(report)}')
        for line in report:
            self.stdout.write('  ' + line)
