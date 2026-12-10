// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { config, proxy } from './proxy';

describe('proxy', () => {
  it('sends the root to Inicio and touches nothing else', () => {
    const response = proxy(new NextRequest('http://localhost:3100/'));

    expect(response.headers.get('location')).toBe('http://localhost:3100/inicio');
    expect(config.matcher).toBe('/');
  });
});
