import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// JSDOM mock for scrollIntoView
window.HTMLElement.prototype.scrollIntoView = vi.fn();
