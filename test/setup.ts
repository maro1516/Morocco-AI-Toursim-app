
import '@testing-library/jest-dom';
import { loadLang } from '../services/i18n';

// MSJ-232: French and Arabic are lazy chunks in the app; tests use them synchronously, so load them up front.
await Promise.all([loadLang('fr'), loadLang('es'), loadLang('ar')]);

// Global WebSocket mock for headless JSDOM environment
class MockWebSocket {
  url: string;
  onopen: (() => void) | null = null;
  onmessage: ((event: any) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: ((error: any) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    setTimeout(() => {
      if (this.onopen) this.onopen();
    }, 10);
  }

  send() {}
  close() {
    setTimeout(() => {
      if (this.onclose) this.onclose();
    }, 10);
  }
}

global.WebSocket = MockWebSocket as any;

// Global ResizeObserver mock for charts and responsive DOM testing in JSDOM
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = MockResizeObserver;

// Mock scrollIntoView for headless testing environments like JSDOM
window.HTMLElement.prototype.scrollIntoView = function() {};


