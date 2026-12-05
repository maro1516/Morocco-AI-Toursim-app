// Dev-only preview of the company tools with sample data, for screenshots and the Norman audit (MSJ-217).
// Not part of the build (vite builds index.html only). Usage: /scripts/preview/business.html?panel=cards&role=finance_manager&lang=fr
import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../index.css';
import { setLang, type Lang } from '../../services/i18n';
import { policyApi, cardApi, rateApi, spendApi, invoiceApi, dutyApi, toDashboard } from '../../services/businessService';
import { dataService } from '../../services/dataService';
import { mfa } from '../../services/mfa';
import { BusinessHub } from '../../components/business/BusinessHub';
import { ApprovalInbox } from '../../components/ApprovalInbox';
import type { ToolId } from '../../components/business/tools';
import type { User, UserRole } from '../../types';

const q = new URLSearchParams(location.search);
setLang((q.get('lang') as Lang) || 'en');
const role = (q.get('role') as UserRole) || 'finance_manager';
const user: User = { id: 'me', email: 'fiona@acme.ma', name: 'Fiona', role, roles: [role], companyId: 'co1' };
const d = (n: number) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const ok = async () => undefined as any;

Object.assign(policyApi, {
  listGroups: async () => [{ id: 'g1', name: 'Executives', maxHotelPricePerNight: 2000, maxFlightPrice: 9000, allowedCategories: [] },
    { id: 'g2', name: 'Field staff', maxHotelPricePerNight: 700, maxFlightPrice: 2500, allowedCategories: ['Hotel', 'Meals', 'Transport'] }],
  listMembers: async () => [{ id: 'm1', name: 'Eve Alaoui', email: null, policyGroupId: 'g2' }, { id: 'm2', name: 'Youssef Bennani', email: null, policyGroupId: 'g1' }, { id: 'm3', name: 'Sara Idrissi', email: null, policyGroupId: null }],
  listBlocked: async () => [{ id: 'b1', name: 'Hotel Atlas Noisy', reason: 'Safety complaints from staff' }],
  createGroup: ok, deleteGroup: ok, assignGroup: ok, addBlocked: ok, removeBlocked: ok,
});
Object.assign(cardApi, {
  listCards: async () => [{ id: 'c1', lastFour: '4417', holderId: 'me', holderName: 'Eve Alaoui', status: 'frozen', receiptBlocked: true },
    { id: 'c2', lastFour: '9001', holderId: 'm2', holderName: 'Youssef Bennani', status: 'active', receiptBlocked: false }],
  listTransactions: async () => [
    { id: 't1', cardId: 'c1', amount: 980, currency: 'MAD', merchant: 'Riad Yasmine Fes', date: d(-12), expenseId: null, hasReceipt: false },
    { id: 't2', cardId: 'c1', amount: 240, currency: 'MAD', merchant: 'Café Clock', date: d(-3), expenseId: 'e1', hasReceipt: false },
    { id: 't3', cardId: 'c2', amount: 120, currency: 'MAD', merchant: 'Petit taxi Casablanca', date: d(-2), expenseId: 'e2', hasReceipt: true }],
  getBlockDays: async () => 7, addTransaction: ok, setBlockDays: ok,
});
Object.assign(rateApi, {
  listPerDiemRates: async () => [{ id: 'r1', country: 'Morocco', city: null, dailyRate: 300, currency: 'MAD', source: 'Acme travel policy 2026, §4' },
    { id: 'r2', country: 'Morocco', city: 'Casablanca', dailyRate: 450, currency: 'MAD', source: 'Acme travel policy 2026, §4' }],
  getMileageRate: async () => ({ rate: 2.5, currency: 'MAD', source: 'Acme travel policy 2026, §5' }),
  listMyTrips: async () => [{ id: 't1', userId: 'me', country: 'Morocco', city: 'Casablanca', start: d(3), end: d(5), purpose: 'Client visit', perDiemExpenseId: null },
    { id: 't2', userId: 'me', country: 'Spain', city: 'Madrid', start: d(20), end: d(21), purpose: 'Trade fair', perDiemExpenseId: null },
    { id: 't3', userId: 'me', country: 'Morocco', city: 'Fes', start: d(-10), end: d(-9), purpose: '', perDiemExpenseId: 'x' }],
  addTrip: ok, claimPerDiem: ok, claimMileage: ok, addPerDiemRate: ok, removePerDiemRate: ok, setMileageRate: ok,
});
Object.assign(spendApi, {
  dashboard: async () => toDashboard({ total: 48250, claims: 37, compliance_rate: 89, other_currencies: { EUR: 3 },
    by_category: [{ key: 'Hotel', total: 21400 }, { key: 'Transport', total: 12600 }, { key: 'Meals', total: 8150 }, { key: 'Per diem', total: 6100 }],
    by_cost_centre: [{ key: '6125-SALES · Sales travel', total: 26800 }, { key: 'PRJ-042 · Riad launch', total: 15200 }, { key: '—', total: 6250 }],
    top_spenders: [{ key: 'Youssef Bennani', total: 14300 }, { key: 'Eve Alaoui', total: 11950 }, { key: 'Sara Idrissi', total: 8200 }],
    by_month: [{ key: '2026-07', total: 5200 }, { key: '2026-08', total: 6900 }, { key: '2026-09', total: 7400 }, { key: '2026-10', total: 12100 }, { key: '2026-11', total: 16650 }] }),
  listCostCentres: async () => [{ id: 'cc1', code: '6125-SALES', name: 'Sales travel', kind: 'cost_centre', active: true }, { id: 'cc2', code: 'PRJ-042', name: 'Riad launch', kind: 'project', active: true }],
  listSchedules: async () => [{ id: 's1', frequency: 'monthly', recipientEmail: 'finance@acme.ma', lastSentAt: null }],
  addCostCentre: ok, setCostCentreActive: ok, addSchedule: ok, removeSchedule: ok,
});
Object.assign(invoiceApi, {
  list: async () => [
    { id: 'i1', supplier: 'Atlas Bus SARL', invoiceNumber: 'F-2026-118', amount: 4200, currency: 'MAD', taxAmount: 700, invoiceDate: d(-4), dueDate: d(26), filePath: 'x', fileHash: null, bookingId: null, status: 'pending', approvalStep: 'finance', approverId: null, submittedBy: 'm1', createdAt: d(-4) },
    { id: 'i2', supplier: 'Atlas Bus', invoiceNumber: 'F-2026-118', amount: 4200, currency: 'MAD', taxAmount: 700, invoiceDate: d(-4), dueDate: null, filePath: null, fileHash: null, bookingId: null, status: 'pending', approvalStep: 'manager', approverId: 'm2', submittedBy: 'm1', createdAt: d(-1) },
    { id: 'i3', supplier: 'Riad Yasmine', invoiceNumber: null, amount: 1800, currency: 'MAD', taxAmount: 0, invoiceDate: d(-20), dueDate: null, filePath: null, fileHash: null, bookingId: null, status: 'approved', approvalStep: null, approverId: null, submittedBy: 'me', createdAt: d(-20) }],
  findDuplicates: async () => [], submit: ok, decide: ok, findDuplicateExpenses: async () => [],
});
Object.assign(dutyApi, {
  travellers: async () => [
    { tripId: '1', userId: 'a', traveller: 'Eve Alaoui', country: 'Morocco', city: 'Casablanca', start: d(1), end: d(3) },
    { tripId: '2', userId: 'b', traveller: 'Youssef Bennani', country: 'Morocco', city: 'Casablanca', start: d(2), end: d(2) },
    { tripId: '3', userId: 'c', traveller: 'Sara Idrissi', country: 'Morocco', city: 'Agadir', start: d(5), end: d(8) },
    { tripId: '4', userId: 'd', traveller: 'Omar Tazi', country: 'Morocco', city: 'Fes', start: d(6), end: d(7) }],
  getOptOut: async () => false, setOptOut: ok,
});
Object.assign(mfa, {
  factors: async () => [{ id: 'f1', name: 'My phone', status: 'verified', createdAt: '' }],
  status: async () => ({ required: false, aal2: true, privileged: true }), enroll: ok, verify: ok, remove: ok, setEnforcement: ok,
});
Object.assign(dataService, {
  getApprovalQueue: async () => [
    { id: 'a1', userId: 'm1', amount: 640, currency: 'MAD', category: 'Hotel', date: d(-2), merchant: 'Riad Rose', status: 'pending', isCompliant: true, taxAmount: 0, approvalPath: 'manager_finance', approvalStep: 'finance', approverId: null },
    { id: 'a2', userId: 'm3', amount: 3100, currency: 'MAD', category: 'Flight', date: d(-1), merchant: 'Royal Air Maroc', status: 'pending', isCompliant: false, taxAmount: 0, approvalPath: 'finance', approvalStep: 'finance', approverId: null }],
  getApprovalLimit: async () => 500, getCompanyApprovers: async () => [], decideExpenses: ok, setApprovalManager: ok, saveApprovalLimit: ok, getExpenses: async () => [],
});

const panel = q.get('panel') || 'hub';
ReactDOM.createRoot(document.getElementById('root')!).render(
  <main className="mx-auto max-w-6xl p-4 sm:p-8">
    {panel === 'approvals' ? <ApprovalInbox user={user} onShowNotification={() => {}} /> : <BusinessHub user={user} initial={panel === 'hub' ? undefined : (panel as ToolId)} />}
  </main>,
);
