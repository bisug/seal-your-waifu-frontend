import { describe, expect, it } from 'bun:test';
import { html, raw } from '../src/legacy/core/dom.js';

describe('html templates', () => {
  it('keeps nested templates as markup instead of escaping them', () => {
    const nested = html`<span class="chip">Ready</span>`;
    const output = String(html`<div>${nested}</div>`);
    expect(output).toContain('<span class="chip">Ready</span>');
    expect(output).not.toContain('&lt;span');
  });

  it('still escapes plain interpolated text', () => {
    const output = String(html`<p>${'<script>alert(1)</script>'}</p>`);
    expect(output).toContain('&lt;script&gt;');
    expect(output).not.toContain('<script>');
  });

  it('keeps explicitly raw fragments as markup', () => {
    const output = String(html`<div>${raw('<b class="x">ok</b>')}</div>`);
    expect(output).toContain('<b class="x">ok</b>');
    expect(output).not.toContain('&lt;b');
  });
});
