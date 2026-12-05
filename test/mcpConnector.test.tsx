import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { McpConnectorPanel, mcpUrl } from '../components/business/McpConnectorPanel';
import { OAuthConsent } from '../components/business/OAuthConsent';
import { axeViolations } from './axeHelper';

const auth = vi.hoisted(() => ({
  getUser: vi.fn(), getAuthorizationDetails: vi.fn(), approveAuthorization: vi.fn(), denyAuthorization: vi.fn(),
}));
vi.mock('../services/supabaseClient', () => ({
  supabase: { auth: { getUser: auth.getUser, oauth: { getAuthorizationDetails: auth.getAuthorizationDetails, approveAuthorization: auth.approveAuthorization, denyAuthorization: auth.denyAuthorization } } },
  unwrap: (r: any) => r.data,
}));

const user = { id: 'u1', email: 'e@x.ma', name: 'Eve', role: 'employee' as const };

beforeEach(() => { Object.values(auth).forEach((f) => f.mockReset()); });

describe('MCP connector panel (MSJ-227)', () => {
  it('builds the connector address from the project URL', () => {
    expect(mcpUrl('https://abc.supabase.co/')).toBe('https://abc.supabase.co/functions/v1/mcp');
    expect(mcpUrl('')).toBeNull();
  });
  it('explains the steps, the read-only list and the limits', () => {
    render(<McpConnectorPanel user={user} />);
    expect(screen.getByText(/Add custom connector/)).toBeInTheDocument();
    expect(screen.getByText('Claims waiting for your approval')).toBeInTheDocument();
    expect(screen.getByText(/cannot submit, approve or change anything/)).toBeInTheDocument();
  });
  it('has no axe violations', async () => {
    const { container } = render(<McpConnectorPanel user={user} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('OAuth consent (MSJ-227)', () => {
  it('shows who asks for what, and approving sends the person back with the code', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    auth.getAuthorizationDetails.mockResolvedValue({ data: { authorization_id: 'a1', redirect_uri: 'https://claude.ai/api/mcp/auth_callback', scope: 'openid email', client: { name: 'Claude' } }, error: null });
    auth.approveAuthorization.mockResolvedValue({ data: { redirect_url: 'https://claude.ai/api/mcp/auth_callback?code=xyz' }, error: null });
    const go = vi.fn();
    render(<OAuthConsent search="?authorization_id=a1" go={go} />);
    expect(await screen.findByRole('heading', { name: 'Claude wants to read your Morocco AI Tour data' })).toBeInTheDocument();
    expect(screen.getByText('openid')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Allow read-only access' }));
    await waitFor(() => expect(go).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=xyz'));
    expect(auth.approveAuthorization).toHaveBeenCalledWith('a1');
  });
  it('denying also returns to the assistant, without access', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    auth.getAuthorizationDetails.mockResolvedValue({ data: { authorization_id: 'a1', redirect_uri: 'https://x/cb', scope: '', client: {} }, error: null });
    auth.denyAuthorization.mockResolvedValue({ data: { redirect_url: 'https://x/cb?error=access_denied' }, error: null });
    const go = vi.fn();
    render(<OAuthConsent search="?authorization_id=a1" go={go} />);
    expect(await screen.findByRole('heading', { name: /An application wants to read/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Deny' }));
    await waitFor(() => expect(go).toHaveBeenCalledWith('https://x/cb?error=access_denied'));
  });
  it('asks to sign in first, and explains an incomplete link', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null } });
    const { unmount } = render(<OAuthConsent search="?authorization_id=a1" go={vi.fn()} />);
    expect(await screen.findByText(/Sign in to Morocco AI Tour first/)).toBeInTheDocument();
    unmount();
    render(<OAuthConsent search="" go={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('This link is incomplete');
  });
});
