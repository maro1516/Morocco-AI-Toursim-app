// MSJ-217: strings for the company tools (Perk benchmark). Kept apart from services/i18n.ts so the
// business layer can grow without touching the traveller dictionary. Same rules: EN, FR and AR for every key,
// {placeholders} replaced, the language follows the app's language switch.
import { useI18n, type Lang } from './i18n';

const en = {
  // Hub
  'hub.title': 'Company tools',
  'hub.subtitle': 'Everything your company sets up for business travel, in one place. Pick a tool to open it.',
  'hub.back': 'All company tools',
  'hub.for.everyone': 'For everyone',
  'hub.for.managers': 'For managers',
  'hub.for.finance': 'For finance',
  'hub.noCompany': 'Join or create a company to use these tools. Ask your finance manager for an invitation.',
  'hub.signIn': 'Sign in to use the company tools.',
  'hub.demo': 'Demo profile: you can look around, nothing is saved.',
  'common.save': 'Save', 'common.saving': 'Saving…', 'common.add': 'Add', 'common.remove': 'Remove', 'common.cancel': 'Cancel',
  'common.loading': 'Loading…', 'common.error': 'Something went wrong: {msg}', 'common.saved': 'Saved.',
  'common.none': 'None yet.', 'common.name': 'Name', 'common.amount': 'Amount', 'common.date': 'Date', 'common.merchant': 'Merchant',
  'common.currency': 'Currency', 'common.status': 'Status', 'common.optional': '(optional)', 'common.required': 'Required',
  'common.employee': 'Employee', 'common.from': 'From', 'common.to': 'To', 'common.city': 'City', 'common.country': 'Country',
  'common.notAllowed': 'Only travel or finance managers can change this. You can still read it.',

  // MSJ-219 policy groups
  'tool.policy.title': 'Policy groups and blocked places',
  'tool.policy.desc': 'Give staff, managers and executives their own limits, and block places your company does not use.',
  'policy.groups': 'Policy groups',
  'policy.groups.help': 'People in a group are checked against the group\'s limits. Everyone else follows the company policy.',
  'policy.group.new': 'New group',
  'policy.group.name.ph': 'e.g. Executives',
  'policy.hotelCap': 'Hotel, per night (MAD)',
  'policy.flightCap': 'Flight (MAD)',
  'policy.categories': 'Allowed categories',
  'policy.categories.help': 'Separate with commas. Leave empty to allow every category.',
  'policy.categories.any': 'All categories',
  'policy.members': 'Who is in which group',
  'policy.member.default': 'Company policy',
  'policy.member.saved': '{name} now follows: {group}.',
  'policy.group.created': 'Group "{name}" created.',
  'policy.group.deleted': 'Group "{name}" deleted. Its members follow the company policy again.',
  'policy.group.deleteConfirm': 'Delete "{name}"? Its members will follow the company policy.',
  'policy.blocked': 'Blocked places',
  'policy.blocked.help': 'Booking requests for these places are refused, and claims there are marked out of policy.',
  'policy.blocked.name.ph': 'Hotel or riad name',
  'policy.blocked.reason.ph': 'Reason, shown to staff',
  'policy.blocked.added': '"{name}" is blocked.',
  'policy.blocked.removed': '"{name}" is no longer blocked.',
  'policy.blocked.empty': 'No place is blocked.',
  'policy.blocked.removeConfirm': 'Unblock "{name}"?',
  'policy.blocked.unblock': 'Unblock',
  'policy.capsInvalid': 'Enter limits of 0 or more.',
} as const;

export type BizKey = keyof typeof en;
type Dict = Record<BizKey, string>;

const fr: Dict = {
  'hub.title': 'Outils de l\'entreprise',
  'hub.subtitle': 'Tout ce que votre entreprise configure pour les déplacements professionnels, au même endroit. Choisissez un outil pour l\'ouvrir.',
  'hub.back': 'Tous les outils',
  'hub.for.everyone': 'Pour tous',
  'hub.for.managers': 'Pour les responsables',
  'hub.for.finance': 'Pour la finance',
  'hub.noCompany': 'Rejoignez ou créez une entreprise pour utiliser ces outils. Demandez une invitation à votre responsable financier.',
  'hub.signIn': 'Connectez-vous pour utiliser les outils de l\'entreprise.',
  'hub.demo': 'Profil de démonstration : vous pouvez explorer, rien n\'est enregistré.',
  'common.save': 'Enregistrer', 'common.saving': 'Enregistrement…', 'common.add': 'Ajouter', 'common.remove': 'Retirer', 'common.cancel': 'Annuler',
  'common.loading': 'Chargement…', 'common.error': 'Un problème est survenu : {msg}', 'common.saved': 'Enregistré.',
  'common.none': 'Rien pour l\'instant.', 'common.name': 'Nom', 'common.amount': 'Montant', 'common.date': 'Date', 'common.merchant': 'Commerçant',
  'common.currency': 'Devise', 'common.status': 'Statut', 'common.optional': '(facultatif)', 'common.required': 'Obligatoire',
  'common.employee': 'Collaborateur', 'common.from': 'Du', 'common.to': 'Au', 'common.city': 'Ville', 'common.country': 'Pays',
  'common.notAllowed': 'Seuls les responsables voyages ou finance peuvent modifier ceci. Vous pouvez le consulter.',

  'tool.policy.title': 'Groupes de politique et lieux bloqués',
  'tool.policy.desc': 'Des plafonds propres au personnel, aux managers et aux dirigeants, et des lieux que votre entreprise n\'utilise pas.',
  'policy.groups': 'Groupes de politique',
  'policy.groups.help': 'Les membres d\'un groupe sont contrôlés selon les plafonds du groupe. Les autres suivent la politique de l\'entreprise.',
  'policy.group.new': 'Nouveau groupe',
  'policy.group.name.ph': 'ex. Dirigeants',
  'policy.hotelCap': 'Hôtel, par nuit (MAD)',
  'policy.flightCap': 'Vol (MAD)',
  'policy.categories': 'Catégories autorisées',
  'policy.categories.help': 'Séparez par des virgules. Laissez vide pour tout autoriser.',
  'policy.categories.any': 'Toutes les catégories',
  'policy.members': 'Qui est dans quel groupe',
  'policy.member.default': 'Politique de l\'entreprise',
  'policy.member.saved': '{name} suit désormais : {group}.',
  'policy.group.created': 'Groupe « {name} » créé.',
  'policy.group.deleted': 'Groupe « {name} » supprimé. Ses membres suivent de nouveau la politique de l\'entreprise.',
  'policy.group.deleteConfirm': 'Supprimer « {name} » ? Ses membres suivront la politique de l\'entreprise.',
  'policy.blocked': 'Lieux bloqués',
  'policy.blocked.help': 'Les demandes de réservation pour ces lieux sont refusées, et les dépenses y sont marquées hors politique.',
  'policy.blocked.name.ph': 'Nom de l\'hôtel ou du riad',
  'policy.blocked.reason.ph': 'Motif, visible par le personnel',
  'policy.blocked.added': '« {name} » est bloqué.',
  'policy.blocked.removed': '« {name} » n\'est plus bloqué.',
  'policy.blocked.empty': 'Aucun lieu bloqué.',
  'policy.blocked.removeConfirm': 'Débloquer « {name} » ?',
  'policy.blocked.unblock': 'Débloquer',
  'policy.capsInvalid': 'Saisissez des plafonds de 0 ou plus.',
};

const ar: Dict = {
  'hub.title': 'أدوات الشركة',
  'hub.subtitle': 'كل ما تضبطه شركتك لسفر العمل في مكان واحد. اختر أداة لفتحها.',
  'hub.back': 'كل أدوات الشركة',
  'hub.for.everyone': 'للجميع',
  'hub.for.managers': 'للمديرين',
  'hub.for.finance': 'للمالية',
  'hub.noCompany': 'انضم إلى شركة أو أنشئ واحدة لاستعمال هذه الأدوات. اطلب دعوة من مدير المالية.',
  'hub.signIn': 'سجّل الدخول لاستعمال أدوات الشركة.',
  'hub.demo': 'ملف تجريبي: يمكنك التصفح، ولا يُحفظ أي شيء.',
  'common.save': 'حفظ', 'common.saving': 'جارٍ الحفظ…', 'common.add': 'إضافة', 'common.remove': 'إزالة', 'common.cancel': 'إلغاء',
  'common.loading': 'جارٍ التحميل…', 'common.error': 'حدث خطأ: {msg}', 'common.saved': 'تم الحفظ.',
  'common.none': 'لا شيء بعد.', 'common.name': 'الاسم', 'common.amount': 'المبلغ', 'common.date': 'التاريخ', 'common.merchant': 'التاجر',
  'common.currency': 'العملة', 'common.status': 'الحالة', 'common.optional': '(اختياري)', 'common.required': 'مطلوب',
  'common.employee': 'الموظف', 'common.from': 'من', 'common.to': 'إلى', 'common.city': 'المدينة', 'common.country': 'البلد',
  'common.notAllowed': 'يمكن لمديري السفر أو المالية فقط تغيير هذا. يمكنك الاطلاع عليه.',

  'tool.policy.title': 'مجموعات السياسة والأماكن المحظورة',
  'tool.policy.desc': 'حدود خاصة بالموظفين والمديرين والإدارة العليا، وحظر أماكن لا تستعملها شركتك.',
  'policy.groups': 'مجموعات السياسة',
  'policy.groups.help': 'يُراجَع أعضاء المجموعة وفق حدودها. والباقون يتبعون سياسة الشركة.',
  'policy.group.new': 'مجموعة جديدة',
  'policy.group.name.ph': 'مثلاً: الإدارة العليا',
  'policy.hotelCap': 'الفندق، لليلة (درهم)',
  'policy.flightCap': 'الطيران (درهم)',
  'policy.categories': 'الفئات المسموح بها',
  'policy.categories.help': 'افصل بفواصل. اتركه فارغاً للسماح بكل الفئات.',
  'policy.categories.any': 'كل الفئات',
  'policy.members': 'من في أي مجموعة',
  'policy.member.default': 'سياسة الشركة',
  'policy.member.saved': '{name} يتبع الآن: {group}.',
  'policy.group.created': 'أُنشئت المجموعة «{name}».',
  'policy.group.deleted': 'حُذفت المجموعة «{name}». يعود أعضاؤها إلى سياسة الشركة.',
  'policy.group.deleteConfirm': 'حذف «{name}»؟ سيتبع أعضاؤها سياسة الشركة.',
  'policy.blocked': 'الأماكن المحظورة',
  'policy.blocked.help': 'تُرفض طلبات الحجز في هذه الأماكن، وتُعدّ المصاريف فيها خارج السياسة.',
  'policy.blocked.name.ph': 'اسم الفندق أو الرياض',
  'policy.blocked.reason.ph': 'السبب، يظهر للموظفين',
  'policy.blocked.added': '«{name}» محظور الآن.',
  'policy.blocked.removed': '«{name}» لم يعد محظوراً.',
  'policy.blocked.empty': 'لا يوجد مكان محظور.',
  'policy.blocked.removeConfirm': 'رفع الحظر عن «{name}»؟',
  'policy.blocked.unblock': 'رفع الحظر',
  'policy.capsInvalid': 'أدخل حدوداً تساوي 0 أو أكثر.',
};

export const BIZ_DICTS: Record<Lang, Dict> = { en, fr, ar };

export function bt(key: BizKey, vars: Record<string, string | number> = {}, l: Lang = 'en'): string {
  const raw = BIZ_DICTS[l][key] ?? en[key];
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', ar: 'ar-MA' };

/** Money in the reader's language. Figures always come from the database, never from this module. */
export function money(amount: number, currency = 'MAD', l: Lang = 'en'): string {
  try {
    return new Intl.NumberFormat(LOCALE[l], { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** t() for the company tools, re-rendered on language change. */
export function useBizI18n() {
  const { lang } = useI18n();
  return { lang, t: (key: BizKey, vars?: Record<string, string | number>) => bt(key, vars, lang), money: (a: number, c?: string) => money(a, c, lang) };
}
