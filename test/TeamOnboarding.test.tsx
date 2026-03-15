import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TeamOnboarding } from '../components/TeamOnboarding';

describe('TeamOnboarding Component', () => {
  it('renders the Team Onboarding header', () => {
    render(<TeamOnboarding />);
    expect(screen.getByText('Team Onboarding')).toBeDefined();
    expect(screen.getByText('Workspace Administration')).toBeDefined();
  });

  it('displays mock team members', () => {
    render(<TeamOnboarding />);
    expect(screen.getByText('Sarah Chen')).toBeDefined();
    expect(screen.getByText('Marcus Johnson')).toBeDefined();
    expect(screen.getByText('Aisha Rahman')).toBeDefined();
  });

  it('opens invite modal when clicking Invite Member', () => {
    render(<TeamOnboarding />);
    
    const inviteBtn = screen.getByRole('button', { name: /Invite Member/i });
    fireEvent.click(inviteBtn);
    
    expect(screen.getByText('Invite Team Member')).toBeDefined();
    expect(screen.getByLabelText('Email Address')).toBeDefined();
  });
});
