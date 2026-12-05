// MSJ-217: the list of company tools and who sees each one. The database still decides every right;
// this list only avoids showing a manager tool to someone who could not use it.
import type React from 'react';
import { BarChart3, CreditCard, FileText, Bot, KeyRound, LifeBuoy, MapPinned, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { BizKey } from '../../services/i18nBusiness';
import type { User } from '../../types';
import { PolicyGroupsPanel } from './PolicyGroupsPanel';
import { CardSpendPanel } from './CardSpendPanel';
import { PerDiemPanel } from './PerDiemPanel';
import { SpendDashboardPanel } from './SpendDashboardPanel';
import { InvoicesPanel } from './InvoicesPanel';
import { DutyOfCarePanel } from './DutyOfCarePanel';
import { SecurityPanel } from './SecurityPanel';
import { McpConnectorPanel } from './McpConnectorPanel';

export type ToolId = 'perdiem' | 'policy' | 'cards' | 'spend' | 'invoices' | 'duty' | 'security' | 'mcp';
export type Audience = 'everyone' | 'managers' | 'finance';

export interface Tool {
  id: ToolId;
  title: BizKey;
  desc: BizKey;
  icon: LucideIcon;
  audience: Audience;
  Panel: React.FC<{ user: User }>;
}

export const TOOLS: Tool[] = [
  { id: 'perdiem', title: 'tool.perdiem.title', desc: 'tool.perdiem.desc', icon: MapPinned, audience: 'everyone', Panel: PerDiemPanel },
  { id: 'policy', title: 'tool.policy.title', desc: 'tool.policy.desc', icon: ShieldCheck, audience: 'everyone', Panel: PolicyGroupsPanel },
  { id: 'cards', title: 'tool.cards.title', desc: 'tool.cards.desc', icon: CreditCard, audience: 'everyone', Panel: CardSpendPanel },
  { id: 'invoices', title: 'tool.invoices.title', desc: 'tool.invoices.desc', icon: FileText, audience: 'everyone', Panel: InvoicesPanel },
  { id: 'duty', title: 'tool.duty.title', desc: 'tool.duty.desc', icon: LifeBuoy, audience: 'everyone', Panel: DutyOfCarePanel },
  { id: 'spend', title: 'tool.spend.title', desc: 'tool.spend.desc', icon: BarChart3, audience: 'finance', Panel: SpendDashboardPanel },
  { id: 'mcp', title: 'tool.mcp.title', desc: 'tool.mcp.desc', icon: Bot, audience: 'everyone', Panel: McpConnectorPanel },
  { id: 'security', title: 'tool.security.title', desc: 'tool.security.desc', icon: KeyRound, audience: 'everyone', Panel: SecurityPanel },
];

const MANAGER = ['admin', 'super_admin', 'travel_manager', 'finance_manager'];
const FINANCE = ['admin', 'super_admin', 'finance_manager'];

/** Tools a person with these roles sees, in display order. */
export function toolsFor(roles: string[]): Tool[] {
  return TOOLS.filter((x) =>
    x.audience === 'everyone'
    || (x.audience === 'managers' && roles.some((r) => MANAGER.includes(r)))
    || (x.audience === 'finance' && roles.some((r) => FINANCE.includes(r))));
}
