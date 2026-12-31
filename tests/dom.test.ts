import { afterEach, describe, expect, it } from 'bun:test';
import { captureFocus, restoreFocus } from '../src/legacy/core/dom.js';

type FakeField = {
  dataset: { field?: string };
  selectionStart?: number | null;
  selectionEnd?: number | null;
  focusedWith?: object;
  range?: [number, number];
  focus: (options?: object) => void;
  setSelectionRange: (start: number, end: number) => void;
};

function fakeField(field?: string): FakeField {
  return {
    dataset: field ? { field } : {},
    focus(options) { this.focusedWith = options; },
    setSelectionRange(start, end) { this.range = [start, end]; },
  };
}

function setActive(element: unknown) {
  (globalThis.document as { activeElement?: unknown }).activeElement = element;
}

afterEach(() => setActive(null));

describe('render focus', () => {
  it('restores focus and caret to the same field after a re-render', () => {
    const previous = fakeField('search');
    previous.selectionStart = 3;
    previous.selectionEnd = 3;
    setActive(previous);
    const container = { contains: (element: unknown) => element === previous };
    const snapshot = captureFocus(container as never);
    expect(snapshot).toEqual({ field: 'search', start: 3, end: 3 });

    const next = fakeField('search');
    restoreFocus({ ...container, querySelectorAll: () => [next] } as never, snapshot);
    expect(next.focusedWith).toEqual({ preventScroll: true });
    expect(next.range).toEqual([3, 3]);
  });

  it('skips focus outside the container and unnamed fields', () => {
    setActive(fakeField('search'));
    expect(captureFocus({ contains: () => false } as never)).toBeNull();
    setActive(fakeField());
    expect(captureFocus({ contains: () => true } as never)).toBeNull();
  });

  it('restores focus without a caret for numeric fields', () => {
    setActive(fakeField('amount'));
    const snapshot = captureFocus({ contains: () => true } as never);
    const next = fakeField('amount');
    restoreFocus({ querySelectorAll: () => [next] } as never, snapshot);
    expect(next.focusedWith).toEqual({ preventScroll: true });
    expect(next.range).toBeUndefined();
  });
});
