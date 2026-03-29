import { render } from '@testing-library/react';
import { Navbar } from './Navbar';
import { NotificationProvider } from './NotificationProvider';
import { describe, it, expect } from 'vitest';

describe('Navbar', () => {
  it('should be centered', () => {
    // This is a placeholder test for TDD
    const { container } = render(
      <NotificationProvider>
        <Navbar 
          activeTab="home"
          setActiveTab={() => {}}
          currentUser={null}
          activeRole="user"
          setActiveRole={() => {}}
          isUserMenuOpen={false}
          setIsUserMenuOpen={() => {}}
          isMobileMenuOpen={false}
          setIsMobileMenuOpen={() => {}}
          setIsAuthModalOpen={() => {}}
          setIsBasketOpen={() => {}}
          reservationsCount={0}
          handleLogout={() => {}}
          isVisible={true}
          logoUrl={null}
        />
      </NotificationProvider>
    );
    const nav = container.querySelector('nav');
    expect(nav?.className).toContain('left-1/2');
    expect(nav?.className).toContain('-translate-x-1/2');
  });
});
