export type CubetazoGroup = 'NACIONAL' | 'INTERNACIONAL_SELTZER';

export interface PromoEligibleItem {
  productId: string;
  name: string;
  categoryName: string;
  quantity: number;
  baseSalePrice: number;
  unitPrice: number;
  discountPercent: number;
}

export const CUBETAZO_UNIT_PRICE: Record<CubetazoGroup, number> = {
  NACIONAL: 60, // 6 x C$ 60 = C$ 360
  INTERNACIONAL_SELTZER: 105, // 6 x C$ 105 = C$ 630
};

export function classifyCubetazoGroup(
  categoryName: string,
  productName: string,
): CubetazoGroup | null {
  const cat = categoryName.toLowerCase();
  const name = productName.toLowerCase();

  if (name.includes('cubeta')) {
    return null;
  }
  if (cat.includes('cervezas nacionales')) {
    return 'NACIONAL';
  }
  if (cat.includes('cervezas internacionales') || cat.includes('seltzer') || name.includes('seltzer')) {
    return 'INTERNACIONAL_SELTZER';
  }
  return null;
}

export interface CubetazoResult<T extends PromoEligibleItem> {
  items: T[];
  appliedBucketsNacional: number;
  appliedBucketsInternacional: number;
  message: string;
  applied: boolean;
}

/**
 * Applies Cubetazo (6-pack promo) pricing to eligible individual beers/seltzers
 * without replacing the underlying SKUs, so real bottle inventory is deducted accurately.
 */
export function applyCubetazoPromo<T extends PromoEligibleItem>(items: T[]): CubetazoResult<T> {
  const groupTotals: Record<CubetazoGroup, number> = {
    NACIONAL: 0,
    INTERNACIONAL_SELTZER: 0,
  };

  for (const item of items) {
    const group = classifyCubetazoGroup(item.categoryName, item.name);
    if (group && item.quantity > 0) {
      groupTotals[group] += item.quantity;
    }
  }

  const bucketsNacional = Math.floor(groupTotals.NACIONAL / 6);
  const bucketsInternacional = Math.floor(groupTotals.INTERNACIONAL_SELTZER / 6);

  if (bucketsNacional === 0 && bucketsInternacional === 0) {
    return {
      items,
      appliedBucketsNacional: 0,
      appliedBucketsInternacional: 0,
      applied: false,
      message:
        'Necesitas al menos 6 cervezas nacionales o 6 internacionales/seltzers en la cuenta para aplicar el Cubetazo.',
    };
  }

  const remainingPromoUnits: Record<CubetazoGroup, number> = {
    NACIONAL: bucketsNacional * 6,
    INTERNACIONAL_SELTZER: bucketsInternacional * 6,
  };

  const updated = items.map((item) => {
    const group = classifyCubetazoGroup(item.categoryName, item.name);
    if (!group || remainingPromoUnits[group] <= 0 || item.quantity <= 0) {
      return item;
    }

    const promoUnitsForLine = Math.min(item.quantity, remainingPromoUnits[group]);
    remainingPromoUnits[group] -= promoUnitsForLine;

    const regularUnitsForLine = item.quantity - promoUnitsForLine;
    const promoUnitPrice = Math.min(item.baseSalePrice, CUBETAZO_UNIT_PRICE[group]);
    const effectiveUnitPrice = Number(
      (
        (promoUnitsForLine * promoUnitPrice + regularUnitsForLine * item.baseSalePrice) /
        item.quantity
      ).toFixed(2),
    );

    return {
      ...item,
      unitPrice: effectiveUnitPrice,
      discountPercent: 0,
    };
  });

  const parts: string[] = [];
  if (bucketsNacional > 0) {
    parts.push(`${bucketsNacional} Cubetazo(s) Nacional (${bucketsNacional * 6} botellas)`);
  }
  if (bucketsInternacional > 0) {
    parts.push(
      `${bucketsInternacional} Cubetazo(s) Internacional/Seltzer (${bucketsInternacional * 6} botellas)`,
    );
  }

  return {
    items: updated,
    appliedBucketsNacional: bucketsNacional,
    appliedBucketsInternacional: bucketsInternacional,
    applied: true,
    message: `Promo aplicada: ${parts.join(' + ')}. El inventario descontará las botellas individuales reales.`,
  };
}
