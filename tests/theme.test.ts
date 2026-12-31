import { describe, expect, it } from 'bun:test';
import { applyTheme, followSystemTheme, getTheme, hasStoredScheme, toggleTheme } from '../src/shared/theme/theme.js';
import { colorSchemeMeta } from './setup';

describe('theme', () => {
  it('applies and persists the selected scheme', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(colorSchemeMeta.content).toBe('dark');
    expect(localStorage.getItem('seal-theme')).toBe('dark');
    expect(getTheme()).toBe('dark');

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(colorSchemeMeta.content).toBe('light');
    expect(localStorage.getItem('seal-theme')).toBe('light');
  });

  it('applies a scheme without persisting it', () => {
    applyTheme('dark');
    applyTheme('light', { persist: false });
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(colorSchemeMeta.content).toBe('light');
    expect(localStorage.getItem('seal-theme')).toBe('dark');
  });

  it('toggles back to system when the target matches it', () => {
    applyTheme('dark');
    expect(toggleTheme()).toBe('light');
    expect(localStorage.getItem('seal-theme')).toBeNull();
    expect(colorSchemeMeta.content).toBe('light dark');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('reports whether a scheme is explicitly stored', () => {
    localStorage.removeItem('seal-theme');
    expect(hasStoredScheme()).toBe(false);
    applyTheme('dark');
    expect(hasStoredScheme()).toBe(true);
    localStorage.removeItem('seal-theme');
  });

  it('keeps the meta at light dark while following system preference', () => {
    localStorage.removeItem('seal-theme');
    applyTheme('dark', { persist: false });
    expect(followSystemTheme()).toBe('light');
    expect(colorSchemeMeta.content).toBe('light dark');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
