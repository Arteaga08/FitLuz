import { describe, expect, it } from 'vitest';
import { placeList } from './placeList';

const view = { width: 440, top: 0, bottom: 900, height: 900 };
const anchor = (top: number, left = 20, width = 180) => ({ top, bottom: top + 44, left, width });

describe('placeList', () => {
  it('opens downwards, as wide as its field', () => {
    expect(placeList(anchor(100), view)).toEqual({ top: '148px', bottom: 'auto', left: '20px', width: '180px', maxHeight: '240px' });
  });

  it('takes what is left below', () => {
    expect(placeList(anchor(650), view).maxHeight).toBe('194px');
  });

  it('goes up only when it hardly fits below', () => {
    expect(placeList(anchor(800), view)).toMatchObject({ top: 'auto', bottom: '104px', maxHeight: '240px' });
  });

  it('stays inside the screen when it is wider than its field', () => {
    expect(placeList(anchor(100, 300, 100), view, 240)).toMatchObject({ left: '192px', width: '240px' });
  });
});
