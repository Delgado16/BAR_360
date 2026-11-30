export type KitchenOrderStatus = 'PENDING' | 'PREPARING' | 'READY';

export interface TableOrderMeta {
  alias: string;
  kitchenNote: string;
  kitchenStatus: KitchenOrderStatus;
  itemNotes: Record<string, string>;
}

export function parseTableOrderMeta(rawNotes: string | null | undefined): TableOrderMeta {
  if (!rawNotes) {
    return { alias: '', kitchenNote: '', kitchenStatus: 'PENDING', itemNotes: {} };
  }
  const trimmed = rawNotes.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<TableOrderMeta>;
      const rawItemNotes = parsed.itemNotes;
      const itemNotes: Record<string, string> = {};
      if (rawItemNotes && typeof rawItemNotes === 'object') {
        for (const [k, v] of Object.entries(rawItemNotes)) {
          if (typeof v === 'string' && v.trim()) {
            itemNotes[k] = v.trim();
          }
        }
      }
      return {
        alias: typeof parsed.alias === 'string' ? parsed.alias : '',
        kitchenNote: typeof parsed.kitchenNote === 'string' ? parsed.kitchenNote : '',
        kitchenStatus:
          parsed.kitchenStatus === 'PREPARING' || parsed.kitchenStatus === 'READY'
            ? parsed.kitchenStatus
            : 'PENDING',
        itemNotes,
      };
    } catch {
      return { alias: trimmed, kitchenNote: '', kitchenStatus: 'PENDING', itemNotes: {} };
    }
  }
  return { alias: trimmed, kitchenNote: '', kitchenStatus: 'PENDING', itemNotes: {} };
}

export function serializeTableOrderMeta(meta: Partial<TableOrderMeta>): string | null {
  const alias = (meta.alias ?? '').trim();
  const kitchenNote = (meta.kitchenNote ?? '').trim();
  const kitchenStatus = meta.kitchenStatus ?? 'PENDING';
  const itemNotes: Record<string, string> = {};
  if (meta.itemNotes) {
    for (const [k, v] of Object.entries(meta.itemNotes)) {
      if (typeof v === 'string' && v.trim()) {
        itemNotes[k] = v.trim();
      }
    }
  }
  if (!alias && !kitchenNote && kitchenStatus === 'PENDING' && Object.keys(itemNotes).length === 0) {
    return null;
  }
  return JSON.stringify({ alias, kitchenNote, kitchenStatus, itemNotes });
}

export function isKitchenCategory(categoryName: string): boolean {
  const lower = categoryName.toLowerCase();
  return lower.includes('comida') || lower.includes('cocina') || lower.includes('alimento');
}
