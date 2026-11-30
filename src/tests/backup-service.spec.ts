import { describe, expect, it, vi, beforeEach } from 'vitest';

const { prismaMock } = vi.hoisted(() => {
  const emptyFindMany = () => vi.fn().mockResolvedValue([]);
  return {
    prismaMock: {
      tenant: { findUnique: vi.fn() },
      businessSettings: { findMany: emptyFindMany() },
      creditSettings: { findMany: emptyFindMany() },
      taxProfile: { findMany: emptyFindMany() },
      productCategory: { findMany: emptyFindMany() },
      expenseCategory: { findMany: emptyFindMany() },
      unitOfMeasure: { findMany: emptyFindMany() },
      paymentMethod: { findMany: emptyFindMany() },
      financialAccount: { findMany: emptyFindMany() },
      documentSequence: { findMany: emptyFindMany() },
      customer: { findMany: emptyFindMany() },
      supplier: { findMany: emptyFindMany() },
      product: { findMany: emptyFindMany() },
      productSupplier: { findMany: emptyFindMany() },
      sale: { findMany: emptyFindMany() },
      saleItem: { findMany: emptyFindMany() },
      saleStatusHistory: { findMany: emptyFindMany() },
      salePayment: { findMany: emptyFindMany() },
      purchase: { findMany: emptyFindMany() },
      purchaseItem: { findMany: emptyFindMany() },
      purchasePayment: { findMany: emptyFindMany() },
      operatingExpense: { findMany: emptyFindMany() },
      inventoryOpeningBalance: { findMany: emptyFindMany() },
      inventoryMovement: { findMany: emptyFindMany() },
      inventoryAdjustment: { findMany: emptyFindMany() },
      inventoryMonthlyCost: { findMany: emptyFindMany() },
      inventoryValuationPeriod: { findMany: emptyFindMany() },
      accountReceivable: { findMany: emptyFindMany() },
      receivableAllocation: { findMany: emptyFindMany() },
      accountPayable: { findMany: emptyFindMany() },
      payableAllocation: { findMany: emptyFindMany() },
      cashMovement: { findMany: emptyFindMany() },
      bankTransfer: { findMany: emptyFindMany() },
      cashAdjustment: { findMany: emptyFindMany() },
      financialReconciliation: { findMany: emptyFindMany() },
      role: { findMany: emptyFindMany() },
      tenantMembership: { findMany: emptyFindMany() },
      auditLog: {
        findMany: emptyFindMany(),
        create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    },
  };
});

vi.mock('@/infrastructure/database/prisma-client', () => ({
  prisma: prismaMock,
}));

import {
  BackupPostgresService,
  buildBackupFilename,
  serializeBackupJson,
} from '@/application/services/backup-pg.service';

describe('BackupPostgresService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates sanitized timestamped backup filenames', () => {
    const date = new Date('2026-11-30T19:15:30.123Z');
    expect(buildBackupFilename('Fronteras Bar!', date)).toBe(
      'respaldo-fronteras-bar--2026-11-30T19-15-30.json',
    );
  });

  it('serializes BigInt values safely in backup JSON', () => {
    const json = serializeBackupJson({
      metadata: {
        format: 'mi-negocio-pro-360-backup',
        version: '1.0',
        exportedAt: '2026-11-30T19:15:30.000Z',
        tenantId: 't-1',
        tenantSlug: 'fronteras-bar',
        tradeName: 'Fronteras Bar',
        tableCount: 1,
        totalRecords: 1,
        recordCounts: { products: 1 },
      },
      data: {
        products: [{ id: 'p-1', sequence: BigInt(42) }],
      },
    });

    const parsed = JSON.parse(json);
    expect(parsed.data.products[0].sequence).toBe('42');
  });

  it('throws when tenant does not exist', async () => {
    prismaMock.tenant.findUnique.mockResolvedValueOnce(null);
    const service = new BackupPostgresService();
    await expect(service.generateTenantBackup('missing-tenant')).rejects.toThrow(
      'Empresa no encontrada para generar el respaldo.',
    );
  });

  it('exports all tenant-scoped tables, counts records, and writes an audit log', async () => {
    prismaMock.tenant.findUnique.mockResolvedValueOnce({
      id: 'tenant-123',
      slug: 'fronteras-bar',
      tradeName: 'Fronteras Bar',
    });
    prismaMock.product.findMany.mockResolvedValueOnce([
      { id: 'prod-1', tenantId: 'tenant-123', name: 'Cerveza' },
      { id: 'prod-2', tenantId: 'tenant-123', name: 'Agua' },
    ]);
    prismaMock.sale.findMany.mockResolvedValueOnce([
      { id: 'sale-1', tenantId: 'tenant-123', saleNumber: 'V-001' },
    ]);

    const service = new BackupPostgresService();
    const result = await service.generateTenantBackup('tenant-123');

    expect(result.filename).toMatch(/^respaldo-fronteras-bar-.*\.json$/);
    expect(result.metadata.tenantId).toBe('tenant-123');
    expect(result.metadata.tableCount).toBe(38);
    expect(result.metadata.recordCounts.tenant).toBe(1);
    expect(result.metadata.recordCounts.products).toBe(2);
    expect(result.metadata.recordCounts.sales).toBe(1);
    expect(result.metadata.totalRecords).toBe(4);

    expect(prismaMock.product.findMany).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-123' },
    });
    expect(prismaMock.saleStatusHistory.findMany).toHaveBeenCalledWith({
      where: { sale: { tenantId: 'tenant-123' } },
    });
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-123',
          action: 'DATABASE_BACKUP_EXPORTED',
          entityType: 'Tenant',
          entityId: 'tenant-123',
        }),
      }),
    );
  });
});
