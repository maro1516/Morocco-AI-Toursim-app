import { useEffect, useRef, useSyncExternalStore } from 'react';

// One open menu at a time across the app. A menu registers itself when it opens;
// opening another menu closes the previous one. Outside click and Escape close the open menu.

let activeMenu: string | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export function getActiveMenu(): string | null {
  return activeMenu;
}

export function subscribeMenu(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function openMenu(id: string): void {
  if (activeMenu === id) return;
  activeMenu = id;
  emit();
}

export function closeMenu(id: string): void {
  if (activeMenu !== id) return;
  activeMenu = null;
  emit();
}

/** Test helper: forget any open menu between tests. */
export function resetMenus(): void {
  activeMenu = null;
  emit();
}

/**
 * Keeps a menu's open state in sync with the shared coordinator.
 * `isOpen` and `setOpen` stay owned by the caller, so controlled menus (App-level state) work too.
 * Returns a ref to attach to the element that wraps both the trigger and the panel: clicks inside it
 * do not count as "outside".
 */
export function useMenu(id: string, isOpen: boolean, setOpen: (open: boolean) => void) {
  const containerRef = useRef<HTMLDivElement>(null);
  const active = useSyncExternalStore(subscribeMenu, getActiveMenu, getActiveMenu);

  // Register while open; unregister on close or unmount.
  useEffect(() => {
    if (!isOpen) return;
    openMenu(id);
    return () => closeMenu(id);
  }, [id, isOpen]);

  // Another menu took the slot: close this one. Read the live value: the render-time `active`
  // is stale for the menu that has just opened itself (its effect below runs first).
  useEffect(() => {
    if (!isOpen) return;
    const current = getActiveMenu();
    if (current !== null && current !== id) setOpen(false);
  }, [active, id, isOpen, setOpen]);

  // Outside pointer or Escape closes it.
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: Event) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && containerRef.current.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, setOpen]);

  return containerRef;
}
