// MSJ-292: admin editor for the business plan.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const svc = vi.hoisted(() => ({
  doc: null as any,
  save: vi.fn(),
  versions: vi.fn(),
}));
vi.mock('../services/internalDocs', async (orig) => {
  const real = await orig<typeof import('../services/internalDocs')>();
  return {
    ...real,
    loadInternalDoc: vi.fn(() => Promise.resolve(svc.doc)),
    saveInternalDoc: svc.save,
    loadDocVersions: svc.versions,
  };
});
const auth = vi.hoisted(() => ({ user: null as any }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ currentUser: auth.user }) }));

const DOC = {
  slug: 'business-plan', title: 'Business plan & functional specification', updatedAt: '2026-12-04T10:00:00Z',
  body: { kicker: 'Internal', sections: [
    { id: 'bp-model', title: '1. Business model', blocks: [{ type: 'p', text: 'Inspired by Evaneos.' }] },
    { id: 'bp-sales', title: '2. Sales', blocks: [{ type: 'table', head: ['Side', 'Gets'], rows: [['Riads', 'Leads']] }] },
  ] },
};
const ADMIN = { id: 'a', role: 'admin', permissions: ['business_plan.read', 'business_plan.edit'] };

beforeEach(() => {
  svc.doc = structuredClone(DOC);
  svc.save.mockReset().mockResolvedValue('2026-12-04T11:00:00Z');
  svc.versions.mockReset().mockResolvedValue([]);
});

async function openEditor() {
  const { BusinessPlanPage } = await import('../components/BusinessPlanPage');
  render(<BusinessPlanPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
}

describe('business plan editor (MSJ-292)', () => {
  it('shows Edit only with business_plan.edit', async () => {
    auth.user = { id: 'r', role: 'admin', permissions: ['business_plan.read'] };
    const { BusinessPlanPage } = await import('../components/BusinessPlanPage');
    render(<BusinessPlanPage />);
    expect(await screen.findByText('Inspired by Evaneos.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('edits a paragraph and a table cell, then saves with the version it opened', async () => {
    auth.user = ADMIN;
    await openEditor();
    const save = screen.getByRole('button', { name: /Save/ }) as HTMLButtonElement;
    expect(save.disabled).toBe(true); // nothing changed yet
    fireEvent.change(screen.getByLabelText('Section 1, Paragraph 1'), { target: { value: 'Marketplace, Evaneos-style.' } });
    fireEvent.change(screen.getByLabelText('Section 2, Table 1, row 1, column 2'), { target: { value: 'Qualified leads' } });
    fireEvent.click(save);
    await waitFor(() => expect(svc.save).toHaveBeenCalledTimes(1));
    const [slug, title, body, expected] = svc.save.mock.calls[0];
    expect(slug).toBe('business-plan');
    expect(title).toBe(DOC.title);
    expect(expected).toBe(DOC.updatedAt);
    expect(body.sections[0].blocks[0].text).toBe('Marketplace, Evaneos-style.');
    expect(body.sections[1].blocks[0].rows[0][1]).toBe('Qualified leads');
    expect(await screen.findByText(/Saved\. The previous version is kept/)).toBeDefined();
    expect(screen.getByText('Marketplace, Evaneos-style.')).toBeDefined();
  });

  it('adds a section with a checklist and blocks saving while a title is empty', async () => {
    auth.user = ADMIN;
    await openEditor();
    fireEvent.click(screen.getByRole('button', { name: /Add a section/ }));
    const sec = screen.getByRole('region', { name: 'Section 3' });
    fireEvent.click(within(sec).getByRole('button', { name: 'Checklist' }));
    fireEvent.change(screen.getByLabelText('Section 3 title'), { target: { value: '' } });
    expect(await screen.findByText('Section 3 needs a title.')).toBeDefined();
    expect((screen.getByRole('button', { name: /Save/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Section 3 title'), { target: { value: '8. Pilots' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(svc.save).toHaveBeenCalled());
    const body = svc.save.mock.calls[0][2];
    expect(body.sections).toHaveLength(3);
    expect(body.sections[2]).toMatchObject({ id: 's-3', title: '8. Pilots' });
    expect(body.sections[2].blocks.map((b: any) => b.type)).toEqual(['p', 'checklist']);
  });

  it('shows the database refusal when the copy is outdated', async () => {
    auth.user = ADMIN;
    svc.save.mockRejectedValueOnce(new Error('This document was changed since you opened it. Reload it, then save again.'));
    await openEditor();
    fireEvent.change(screen.getByLabelText('Section 1, Paragraph 1'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/changed since you opened it/);
  });

  it('restores an earlier version into the editor without saving', async () => {
    auth.user = ADMIN;
    svc.versions.mockResolvedValueOnce([{ id: 7, title: 'Old plan', savedAt: '2026-12-01T09:00:00Z', body: { sections: [{ id: 'old', title: 'Old section', blocks: [] }] } }]);
    await openEditor();
    fireEvent.click(screen.getByRole('button', { name: /History/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Restore' }));
    expect((screen.getByLabelText('Section 1 title') as HTMLInputElement).value).toBe('Old section');
    expect(svc.save).not.toHaveBeenCalled();
  });
});

describe('docProblems mirrors the database rules', () => {
  it('flags short titles, empty or duplicate sections and table widths', async () => {
    const { docProblems } = await import('../services/internalDocs');
    expect(docProblems('Plan', { sections: [{ id: 'a', title: 'A', blocks: [] }] })).toEqual([]);
    expect(docProblems('ab', { sections: [] })).toContain('Title: 3 to 200 characters.');
    const p = docProblems('Plan', { sections: [{ id: 'a', title: ' ', blocks: [] }, { id: 'a', title: 'B', blocks: [{ type: 'table', head: [], rows: [] }] }] });
    expect(p).toEqual(expect.arrayContaining(['Section 1 needs a title.', 'Section 2 repeats the id a.', 'Section 2: a table needs 1 to 8 columns.']));
  });
});
