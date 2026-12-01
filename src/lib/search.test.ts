import { PRODUCTS } from '../data/products';
import { matchesQuery } from './search';

const find = (query: string) => PRODUCTS.filter((p) => matchesQuery(p, query)).map((p) => p.id);

describe('matchesQuery (header product search)', () => {
  it('matches everything for an empty or blank query', () => {
    expect(find('')).toHaveLength(PRODUCTS.length);
    expect(find('   ')).toHaveLength(PRODUCTS.length);
  });

  it('is case-insensitive and matches part of a name', () => {
    expect(find('MILK')).toContain('milk');
    expect(find('rice')).toContain('rice');
    expect(find('salm')).toEqual(['salmon']);
  });

  it('matches category and pack size text', () => {
    expect(find('bakery').sort()).toEqual(['bagels', 'bread']);
    expect(find('2 kg')).toContain('rice');
  });

  it('requires every word to match, in any order', () => {
    expect(find('chicken breast')).toEqual(['chicken']);
    expect(find('breast chicken')).toEqual(['chicken']);
    expect(find('chicken salmon')).toEqual([]);
  });

  it('returns nothing for text that is in no product', () => {
    expect(find('zzzz')).toEqual([]);
  });
});
