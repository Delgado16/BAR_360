import { prisma } from '@/infrastructure/database/prisma-client';

export interface TenantBackupMetadata {
  format: 'mi-negocio-pro-360-backup';
  version: '1.0';
  exportedAt: string;
  tenantId: string;
  tenantSlug: string;
  tradeName: string;
  tableCount: number;
  totalRecords: number;
  recordCounts: Record<string, number>;
}

export interface TenantBackupPayload {
  metadata: TenantBackupMetadata;
  data: Record<string, unknown[]>;
}

export interface GeneratedTenantBackup {
  filename: string;
  content: string;
  metadata: TenantBackupMetadata;
}

/**
 * Serializes a backup payload to formatted JSON while safely handling BigInt values.
 */
export function serializeBackupJson(payload: TenantBackupPayload): string {
  return JSON.stringify(
    payload,
    (_key, value) => (typeof value === 'bigint' ? value.toString() : value),
    2,
  );
}

/**
 * Builds a safe, timestamped backup filename for a given tenant slug.
 */
export function buildBackupFilename(tenantSlug: string, exportedAt: Date): string {
  const safeSlug = tenantSlug.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'negocio';
  const iso = exportedAt.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `respaldo-${safeSlug}-${iso}.json`;
}

export class BackupPostgresService {
  /**
   * Exports all tenant-scoped tables from PostgreSQL into a structured JSON backup
   * and records an audit log entry.
   */
  async generateTenantBackup(tenantId: string): Promise<GeneratedTenantBackup> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new Error('Empresa no encontrada para generar el respaldo.');
    }

    const exportedAt = new Date();

    const [
      businessSettings,
      creditSettings,
      taxProfiles,
      productCategories,
      expenseCategories,
      unitsOfMeasure,
      paymentMethods,
      financialAccounts,
      documentSequences,
      customers,
      suppliers,
      products,
      productSuppliers,
      sales,
      saleItems,
      saleStatusHistory,
      salePayments,
      purchases,
      purchaseItems,
      purchasePayments,
      operatingExpenses,
      inventoryOpeningBalances,
      inventoryMovements,
      inventoryAdjustments,
      inventoryMonthlyCosts,
      inventoryValuationPeriods,
      accountsReceivable,
      receivableAllocations,
      accountsPayable,
      payableAllocations,
      cashMovements,
      bankTransfers,
      cashAdjustments,
      financialReconciliations,
      roles,
      tenantMemberships,
      auditLogs,
    ] = await Promise.all([
      prisma.businessSettings.findMany({ where: { tenantId } }),
      prisma.creditSettings.findMany({ where: { tenantId } }),
      prisma.taxProfile.findMany({ where: { tenantId } }),
      prisma.productCategory.findMany({ where: { tenantId } }),
      prisma.expenseCategory.findMany({ where: { tenantId } }),
      prisma.unitOfMeasure.findMany({ where: { tenantId } }),
      prisma.paymentMethod.findMany({ where: { tenantId } }),
      prisma.financialAccount.findMany({ where: { tenantId } }),
      prisma.documentSequence.findMany({ where: { tenantId } }),
      prisma.customer.findMany({ where: { tenantId } }),
      prisma.supplier.findMany({ where: { tenantId } }),
      prisma.product.findMany({ where: { tenantId } }),
      prisma.productSupplier.findMany({ where: { tenantId } }),
      prisma.sale.findMany({ where: { tenantId } }),
      prisma.saleItem.findMany({ where: { tenantId } }),
      prisma.saleStatusHistory.findMany({ where: { sale: { tenantId } } }),
      prisma.salePayment.findMany({ where: { tenantId } }),
      prisma.purchase.findMany({ where: { tenantId } }),
      prisma.purchaseItem.findMany({ where: { tenantId } }),
      prisma.purchasePayment.findMany({ where: { tenantId } }),
      prisma.operatingExpense.findMany({ where: { tenantId } }),
      prisma.inventoryOpeningBalance.findMany({ where: { tenantId } }),
      prisma.inventoryMovement.findMany({ where: { tenantId } }),
      prisma.inventoryAdjustment.findMany({ where: { tenantId } }),
      prisma.inventoryMonthlyCost.findMany({ where: { tenantId } }),
      prisma.inventoryValuationPeriod.findMany({ where: { tenantId } }),
      prisma.accountReceivable.findMany({ where: { tenantId } }),
      prisma.receivableAllocation.findMany({ where: { tenantId } }),
      prisma.accountPayable.findMany({ where: { tenantId } }),
      prisma.payableAllocation.findMany({ where: { tenantId } }),
      prisma.cashMovement.findMany({ where: { tenantId } }),
      prisma.bankTransfer.findMany({ where: { tenantId } }),
      prisma.cashAdjustment.findMany({ where: { tenantId } }),
      prisma.financialReconciliation.findMany({ where: { tenantId } }),
      prisma.role.findMany({ where: { tenantId } }),
      prisma.tenantMembership.findMany({ where: { tenantId } }),
      prisma.auditLog.findMany({ where: { tenantId } }),
    ]);

    const data: Record<string, unknown[]> = {
      tenant: [tenant],
      businessSettings,
      creditSettings,
      taxProfiles,
      productCategories,
      expenseCategories,
      unitsOfMeasure,
      paymentMethods,
      financialAccounts,
      documentSequences,
      customers,
      suppliers,
      products,
      productSuppliers,
      sales,
      saleItems,
      saleStatusHistory,
      salePayments,
      purchases,
      purchaseItems,
      purchasePayments,
      operatingExpenses,
      inventoryOpeningBalances,
      inventoryMovements,
      inventoryAdjustments,
      inventoryMonthlyCosts,
      inventoryValuationPeriods,
      accountsReceivable,
      receivableAllocations,
      accountsPayable,
      payableAllocations,
      cashMovements,
      bankTransfers,
      cashAdjustments,
      financialReconciliations,
      roles,
      tenantMemberships,
      auditLogs,
    };

    const recordCounts: Record<string, number> = {};
    let totalRecords = 0;
    for (const [tableName, rows] of Object.entries(data)) {
      recordCounts[tableName] = rows.length;
      totalRecords += rows.length;
    }

    const metadata: TenantBackupMetadata = {
      format: 'mi-negocio-pro-360-backup',
      version: '1.0',
      exportedAt: exportedAt.toISOString(),
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      tradeName: tenant.tradeName,
      tableCount: Object.keys(data).length,
      totalRecords,
      recordCounts,
    };

    const payload: TenantBackupPayload = { metadata, data };
    const content = serializeBackupJson(payload);
    const filename = buildBackupFilename(tenant.slug, exportedAt);

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        action: 'DATABASE_BACKUP_EXPORTED',
        entityType: 'Tenant',
        entityId: tenant.id,
        afterJson: {
          filename,
          tableCount: metadata.tableCount,
          totalRecords: metadata.totalRecords,
          exportedAt: metadata.exportedAt,
        },
        reason: 'Respaldo manual descargado desde Configuración del Negocio',
      },
    });

    return { filename, content, metadata };
  }
}
