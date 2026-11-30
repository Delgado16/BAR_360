import { describe, expect, it } from 'vitest';
import { applyCubetazoPromo, classifyCubetazoGroup } from '@/lib/bar-promos';

describe('bar-promos (Cubetazo x6)', () => {
  it('classifies national beers, international beers, and seltzers, excluding pre-bundled cubetas', () => {
    expect(classifyCubetazoGroup('Cervezas Nacionales', 'Toña Clásica 355ml')).toBe('NACIONAL');
    expect(classifyCubetazoGroup('Cervezas Internacionales', 'Corona Extra 355ml')).toBe(
      'INTERNACIONAL_SELTZER',
    );
    expect(classifyCubetazoGroup('Cervezas Internacionales', 'Topo Chico Hard Seltzer')).toBe(
      'INTERNACIONAL_SELTZER',
    );
    expect(classifyCubetazoGroup('Cervezas Nacionales', 'Cubeta Nacional (6 Cervezas)')).toBeNull();
    expect(classifyCubetazoGroup('Rones', 'Flor de Caña 7 Años (Shot)')).toBeNull();
  });

  it('does not apply when fewer than 6 eligible units are in the cart', () => {
    const res = applyCubetazoPromo([
      {
        productId: '1',
        name: 'Toña Clásica 355ml',
        categoryName: 'Cervezas Nacionales',
        quantity: 5,
        baseSalePrice: 65,
        unitPrice: 65,
        discountPercent: 0,
      },
    ]);

    expect(res.applied).toBe(false);
    expect(res.items[0]?.unitPrice).toBe(65);
  });

  it('applies Cubetazo pricing across mixed national beers totaling 6 bottles', () => {
    const res = applyCubetazoPromo([
      {
        productId: '1',
        name: 'Toña Clásica 355ml',
        categoryName: 'Cervezas Nacionales',
        quantity: 3,
        baseSalePrice: 65,
        unitPrice: 65,
        discountPercent: 0,
      },
      {
        productId: '2',
        name: 'Victoria Frost 355ml',
        categoryName: 'Cervezas Nacionales',
        quantity: 3,
        baseSalePrice: 70,
        unitPrice: 70,
        discountPercent: 0,
      },
    ]);

    expect(res.applied).toBe(true);
    expect(res.appliedBucketsNacional).toBe(1);
    expect(res.items[0]?.unitPrice).toBe(60);
    expect(res.items[1]?.unitPrice).toBe(60);
    const total = res.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    expect(total).toBe(360);
  });

  it('charges 6 bottles at promo price and 1 extra bottle at regular price when quantity is 7', () => {
    const res = applyCubetazoPromo([
      {
        productId: '1',
        name: 'Toña Clásica 355ml',
        categoryName: 'Cervezas Nacionales',
        quantity: 7,
        baseSalePrice: 65,
        unitPrice: 65,
        discountPercent: 0,
      },
    ]);

    expect(res.applied).toBe(true);
    expect(res.appliedBucketsNacional).toBe(1);
    // (6 * 60 + 1 * 65) / 7 = 60.71
    expect(res.items[0]?.unitPrice).toBe(60.71);
  });

  it('applies Cubetazo pricing to mixed international beers and seltzers', () => {
    const res = applyCubetazoPromo([
      {
        productId: '10',
        name: 'Corona Extra 355ml',
        categoryName: 'Cervezas Internacionales',
        quantity: 4,
        baseSalePrice: 110,
        unitPrice: 110,
        discountPercent: 0,
      },
      {
        productId: '11',
        name: 'Topo Chico Hard Seltzer (Fresa Guayaba) 355ml',
        categoryName: 'Cervezas Internacionales',
        quantity: 2,
        baseSalePrice: 115,
        unitPrice: 115,
        discountPercent: 0,
      },
    ]);

    expect(res.applied).toBe(true);
    expect(res.appliedBucketsInternacional).toBe(1);
    expect(res.items[0]?.unitPrice).toBe(105);
    expect(res.items[1]?.unitPrice).toBe(105);
    const total = res.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    expect(total).toBe(630);
  });
});
