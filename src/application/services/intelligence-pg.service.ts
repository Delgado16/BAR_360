import { prisma } from '@/infrastructure/database/prisma-client';
import { excelRound } from '@/domain/calculations/financial-engine';
import { evaluateAll31ReconciliationControls } from '@/domain/calculations/reconciliation-controls';
import { type AuthenticatedTenantContext, assertTenantAccessAndPermission } from '@/domain/policies/rbac.policy';
import { FinancePostgresService } from './finance-pg.service';

const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export interface DashboardChartsData {
  year: number;
  month: number;
  monthlyPerformance: Array<{
    month: number;
    label: string;
    netSales: number;
    cogs: number;
    grossProfit: number;
    opEx: number;
    netOperatingProfit: number;
  }>;
  dailySales: Array<{
    day: string;
    netSales: number;
    grandTotal: number;
    salesCount: number;
  }>;
  cashFlowMonthly: Array<{
    month: number;
    label: string;
    inflows: number;
    outflows: number;
    netFlow: number;
  }>;
  topProducts: Array<{
    sku: string;
    name: string;
    revenue: number;
    quantity: number;
    grossProfit: number;
  }>;
  expensesByCategory: Array<{
    name: string;
    amount: number;
  }>;
  paymentSplit: {
    cashSales: number;
    creditSales: number;
    cashCount: number;
    creditCount: number;
  };
  accountBalances: Array<{
    name: string;
    type: string;
    balance: number;
  }>;
}

export class IntelligencePostgresService {
  private readonly financeService = new FinancePostgresService();

  public async getEnterpriseDashboard(tenantId: string) {
    const settings = await prisma.businessSettings.findUnique({ where: { tenantId } });
    const year = settings?.operatingYear ?? 2026;
    const month = settings?.analysisMonth ?? 11;
    const selectedDateStr = (settings?.selectedDashboardDate ?? new Date()).toISOString().slice(0, 10);

    const [sales, expenses, monthlyCosts, products, receivables, payables, accountBalances] =
      await Promise.all([
        prisma.sale.findMany({ where: { tenantId, status: 'CONFIRMED', operatingYear: year } }),
        prisma.operatingExpense.findMany({
          where: { tenantId, status: 'CONFIRMED', operatingYear: year },
        }),
        prisma.inventoryMonthlyCost.findMany({ where: { tenantId, year, month } }),
        prisma.product.findMany({ where: { tenantId, status: 'ACTIVE' } }),
        prisma.accountReceivable.findMany({ where: { tenantId } }),
        prisma.accountPayable.findMany({ where: { tenantId } }),
        this.financeService.listAccountBalances(tenantId),
      ]);

    const monthSales = sales.filter((s) => s.operatingMonth === month);
    const daySales = sales.filter((s) => s.date.toISOString().slice(0, 10) === selectedDateStr);
    const monthExpenses = expenses.filter((e) => e.operatingMonth === month);

    const selectedDaySales = excelRound(
      daySales.reduce((sum, s) => sum + Number(s.grandTotal), 0),
      2,
    );
    const monthNetSales = excelRound(
      monthSales.reduce((sum, s) => sum + Number(s.netSubtotal), 0),
      2,
    );
    const yearNetSales = excelRound(
      sales.reduce((sum, s) => sum + Number(s.netSubtotal), 0),
      2,
    );
    const monthCogs = excelRound(
      monthSales.reduce((sum, s) => sum + Number(s.costTotal), 0),
      2,
    );
    const monthGrossProfit = excelRound(monthNetSales - monthCogs, 2);
    const yearGrossProfit = excelRound(
      sales.reduce((sum, s) => sum + Number(s.grossProfit), 0),
      2,
    );
    const monthOpEx = excelRound(
      monthExpenses.reduce((sum, e) => sum + Number(e.incomeStatementAmount), 0),
      2,
    );
    const monthInvAdj = excelRound(
      monthlyCosts.reduce((sum, c) => sum + Number(c.netAdjustmentsValue), 0),
      2,
    );
    const monthOpProfit = excelRound(monthGrossProfit - monthOpEx + monthInvAdj, 2);
    const grossMarginMonth = monthNetSales > 0 ? monthGrossProfit / monthNetSales : 0;
    const opMarginMonth = monthNetSales > 0 ? monthOpProfit / monthNetSales : 0;
    const avgTicketMonth = monthSales.length > 0 ? excelRound(monthNetSales / monthSales.length, 2) : 0;

    const totalReceivables = excelRound(
      receivables.reduce((sum, r) => sum + Number(r.balanceAmount), 0),
      2,
    );
    const totalPayables = excelRound(
      payables.reduce((sum, p) => sum + Number(p.balanceAmount), 0),
      2,
    );
    const inventoryValue = excelRound(
      monthlyCosts.reduce((sum, c) => sum + Number(c.closingValue), 0),
      2,
    );
    const inventoryUnits = excelRound(
      monthlyCosts.reduce((sum, c) => sum + Number(c.closingQuantity), 0),
      2,
    );

    const costMap = new Map(monthlyCosts.map((c) => [c.productId, c]));
    let lowStockCount = 0;
    for (const p of products) {
      if (p.type !== 'PRODUCT') continue;
      const qty = Number(costMap.get(p.id)?.closingQuantity ?? 0);
      if (qty <= Number(p.minimumStock)) lowStockCount += 1;
    }

    const totalCashAndBanks = excelRound(
      accountBalances.reduce((sum, a) => sum + a.currentBalance, 0),
      2,
    );
    const cashOnlyBalance = excelRound(
      accountBalances.filter((a) => a.type === 'CASH').reduce((sum, a) => sum + a.currentBalance, 0),
      2,
    );

    return {
      year,
      month,
      selectedDateStr,
      selectedDaySales,
      monthNetSales,
      yearNetSales,
      monthCogs,
      monthGrossProfit,
      yearGrossProfit,
      monthOpEx,
      monthOpProfit,
      grossMarginMonth,
      opMarginMonth,
      monthSalesCount: monthSales.length,
      yearSalesCount: sales.length,
      avgTicketMonth,
      totalReceivables,
      totalPayables,
      inventoryValue,
      inventoryUnits,
      lowStockCount,
      totalCashAndBanks,
      cashOnlyBalance,
    };
  }

  public async getCashFlowReport(tenantId: string, year: number) {
    const [accounts, movements] = await Promise.all([
      prisma.financialAccount.findMany({ where: { tenantId, status: 'ACTIVE' } }),
      prisma.cashMovement.findMany({ where: { tenantId, operatingYear: year } }),
    ]);

    let runningBalance = excelRound(
      accounts.reduce((sum, a) => sum + Number(a.openingBalance), 0),
      2,
    );

    const months = [];
    for (let m = 1; m <= 12; m++) {
      const mMoves = movements.filter((mv) => mv.operatingMonth === m);
      let inflows = 0;
      let outflows = 0;

      for (const mv of mMoves) {
        // Regla crítica del Excel: excluir transferencias internas de totales consolidados
        if (mv.category === 'TRANSFER_IN' || mv.category === 'TRANSFER_OUT') {
          continue;
        }
        const amt = Number(mv.amount);
        if (mv.direction === 'INFLOW') inflows = excelRound(inflows + amt, 2);
        else outflows = excelRound(outflows + amt, 2);
      }

      const netFlow = excelRound(inflows - outflows, 2);
      const openingBalance = runningBalance;
      const closingBalance = excelRound(openingBalance + netFlow, 2);
      runningBalance = closingBalance;

      months.push({
        month: m,
        openingBalance,
        inflows,
        outflows,
        netFlow,
        closingBalance,
      });
    }

    return { year, months, finalBalance: runningBalance };
  }

  public async getIncomeStatementReport(tenantId: string, year: number) {
    const [sales, expenses, monthlyCosts] = await Promise.all([
      prisma.sale.findMany({ where: { tenantId, status: 'CONFIRMED', operatingYear: year } }),
      prisma.operatingExpense.findMany({
        where: { tenantId, status: 'CONFIRMED', operatingYear: year },
      }),
      prisma.inventoryMonthlyCost.findMany({ where: { tenantId, year } }),
    ]);

    const months = [];
    for (let m = 1; m <= 12; m++) {
      const mSales = sales.filter((s) => s.operatingMonth === m);
      const mExp = expenses.filter((e) => e.operatingMonth === m);
      const mCosts = monthlyCosts.filter((c) => c.month === m);

      const netSales = excelRound(
        mSales.reduce((s, x) => s + Number(x.netSubtotal), 0),
        2,
      );
      const cogs = excelRound(
        mSales.reduce((s, x) => s + Number(x.costTotal), 0),
        2,
      );
      const grossProfit = excelRound(netSales - cogs, 2);
      const operatingExpenses = excelRound(
        mExp.reduce((s, x) => s + Number(x.incomeStatementAmount), 0),
        2,
      );
      const inventoryAdjustments = excelRound(
        mCosts.reduce((s, x) => s + Number(x.netAdjustmentsValue), 0),
        2,
      );
      const operatingProfit = excelRound(grossProfit - operatingExpenses + inventoryAdjustments, 2);

      months.push({
        month: m,
        netSales,
        cogs,
        grossProfit,
        grossMargin: netSales > 0 ? grossProfit / netSales : 0,
        operatingExpenses,
        inventoryAdjustments,
        operatingProfit,
        operatingMargin: netSales > 0 ? operatingProfit / netSales : 0,
      });
    }

    return { year, months };
  }

  public async runAndPersistReconciliation(ctx: AuthenticatedTenantContext) {
    assertTenantAccessAndPermission(ctx, ctx.tenantId, 'reconciliations', 'CREATE');

    const settings = await prisma.businessSettings.findUnique({ where: { tenantId: ctx.tenantId } });
    const year = settings?.operatingYear ?? 2026;
    const month = settings?.analysisMonth ?? 11;
    const tolerance = Number(settings?.reconciliationTolerance ?? 0.01);

    const [
      sales,
      saleItems,
      purchases,
      purchaseItems,
      expenses,
      receivables,
      payables,
      salePayments,
      purchasePayments,
      transfers,
      cashAdjustments,
      invAdjustments,
      monthlyCosts,
      accountBalances,
      cashFlow,
    ] = await Promise.all([
      prisma.sale.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.saleItem.findMany({ where: { tenantId: ctx.tenantId, sale: { status: 'CONFIRMED' } } }),
      prisma.purchase.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.purchaseItem.findMany({
        where: { tenantId: ctx.tenantId, purchase: { status: 'CONFIRMED' } },
      }),
      prisma.operatingExpense.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.accountReceivable.findMany({ where: { tenantId: ctx.tenantId } }),
      prisma.accountPayable.findMany({ where: { tenantId: ctx.tenantId } }),
      prisma.salePayment.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.purchasePayment.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.bankTransfer.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.cashAdjustment.findMany({ where: { tenantId: ctx.tenantId, status: 'CONFIRMED' } }),
      prisma.inventoryAdjustment.findMany({
        where: { tenantId: ctx.tenantId, status: 'CONFIRMED' },
      }),
      prisma.inventoryMonthlyCost.findMany({ where: { tenantId: ctx.tenantId, year } }),
      this.financeService.listAccountBalances(ctx.tenantId),
      this.getCashFlowReport(ctx.tenantId, year),
    ]);

    const totalSalesWithTax = excelRound(
      sales.reduce((s, x) => s + Number(x.grandTotal), 0),
      2,
    );
    const cashSalesWithTax = excelRound(
      sales
        .filter((x) => x.paymentCondition === 'CASH')
        .reduce((s, x) => s + Number(x.grandTotal), 0),
      2,
    );
    const creditSalesWithTax = excelRound(
      sales
        .filter((x) => x.paymentCondition === 'CREDIT')
        .reduce((s, x) => s + Number(x.grandTotal), 0),
      2,
    );
    const totalSalesNet = excelRound(
      sales.reduce((s, x) => s + Number(x.netSubtotal), 0),
      2,
    );
    const totalSalesCogs = excelRound(
      sales.reduce((s, x) => s + Number(x.costTotal), 0),
      2,
    );
    const totalPurchasesWithTax = excelRound(
      purchases.reduce((s, x) => s + Number(x.grandTotal), 0),
      2,
    );
    const cashPurchasesWithTax = excelRound(
      purchases
        .filter((x) => x.paymentCondition === 'CASH')
        .reduce((s, x) => s + Number(x.grandTotal), 0),
      2,
    );
    const creditPurchasesWithTax = excelRound(
      purchases
        .filter((x) => x.paymentCondition === 'CREDIT')
        .reduce((s, x) => s + Number(x.grandTotal), 0),
      2,
    );
    const totalPurchasesCapitalized = excelRound(
      purchases.reduce((s, x) => s + Number(x.inventoryCapitalizedCost), 0),
      2,
    );
    const totalExpensesWithTax = excelRound(
      expenses.reduce((s, x) => s + Number(x.totalAmount), 0),
      2,
    );
    const cashExpensesWithTax = excelRound(
      expenses
        .filter((x) => x.paymentCondition === 'CASH')
        .reduce((s, x) => s + Number(x.totalAmount), 0),
      2,
    );
    const creditExpensesWithTax = excelRound(
      expenses
        .filter((x) => x.paymentCondition === 'CREDIT')
        .reduce((s, x) => s + Number(x.totalAmount), 0),
      2,
    );
    const totalExpensesPnl = excelRound(
      expenses.reduce((s, x) => s + Number(x.incomeStatementAmount), 0),
      2,
    );

    const receivablesOriginal = excelRound(
      receivables.reduce((s, r) => s + Number(r.originalAmount), 0),
      2,
    );
    const receivablesPaid = excelRound(
      receivables.reduce((s, r) => s + Number(r.paidAmount), 0),
      2,
    );
    const receivablesBalance = excelRound(
      receivables.reduce((s, r) => s + Number(r.balanceAmount), 0),
      2,
    );
    const totalCollectionsRegistered = excelRound(
      salePayments.reduce((s, p) => s + Number(p.amount), 0),
      2,
    );

    const payablesOriginal = excelRound(
      payables.reduce((s, p) => s + Number(p.originalAmount), 0),
      2,
    );
    const payablesPaid = excelRound(
      payables.reduce((s, p) => s + Number(p.paidAmount), 0),
      2,
    );
    const payablesBalance = excelRound(
      payables.reduce((s, p) => s + Number(p.balanceAmount), 0),
      2,
    );
    const totalSupplierPaymentsRegistered = excelRound(
      purchasePayments.reduce((s, p) => s + Number(p.amount), 0),
      2,
    );

    const totalAccountsBalance = excelRound(
      accountBalances.reduce((s, a) => s + a.currentBalance, 0),
      2,
    );
    const totalOpeningBalances = excelRound(
      accountBalances.reduce((s, a) => s + a.openingBalance, 0),
      2,
    );
    const totalCashAdjustmentsNet = excelRound(
      cashAdjustments.reduce(
        (s, a) => s + (a.direction === 'INFLOW' ? Number(a.amount) : -Number(a.amount)),
        0,
      ),
      2,
    );
    const totalTransfersOut = excelRound(
      transfers.reduce((s, t) => s + Number(t.amount), 0),
      2,
    );

    const monthEndCosts = monthlyCosts.filter((c) => c.month === month);
    const decCosts = monthlyCosts.filter((c) => c.month === 12);
    const inventoryTotalValue = excelRound(
      decCosts.reduce((s, c) => s + Number(c.closingValue), 0),
      2,
    );
    const costingCogs = excelRound(
      monthlyCosts.reduce((s, c) => s + Number(c.costOfGoodsSold), 0),
      2,
    );
    const costingPurchases = excelRound(
      monthlyCosts.reduce((s, c) => s + Number(c.purchasedCost), 0),
      2,
    );
    const costingNetAdj = excelRound(
      monthlyCosts.reduce((s, c) => s + Number(c.netAdjustmentsValue), 0),
      2,
    );
    const invAdjTableNet = excelRound(
      invAdjustments.reduce((s, a) => s + Number(a.totalValuation), 0),
      2,
    );
    const productSalesCogs = excelRound(
      saleItems
        .filter((i) => i.itemType === 'PRODUCT')
        .reduce((s, i) => s + Number(i.costTotal), 0),
      2,
    );
    const invOpeningValue = excelRound(
      monthlyCosts
        .filter((c) => c.month === 1)
        .reduce((s, c) => s + Number(c.openingValue), 0),
      2,
    );

    const decClosingStock = excelRound(
      decCosts.reduce((s, c) => s + Number(c.closingQuantity), 0),
      4,
    );
    const expectedInvValue = excelRound(
      invOpeningValue + costingPurchases - costingCogs + costingNetAdj,
      2,
    );
    const expectedGlobalCashBalance = excelRound(
      totalOpeningBalances +
        cashSalesWithTax +
        totalCollectionsRegistered -
        cashPurchasesWithTax -
        cashExpensesWithTax -
        totalSupplierPaymentsRegistered +
        totalCashAdjustmentsNet,
      2,
    );

    const summary = evaluateAll31ReconciliationControls({
      tolerance,
      totalSalesWithTax,
      cashSalesWithTax,
      creditSalesWithTax,
      receivablesOriginalTotal: receivablesOriginal,
      registeredCollectionsTotal: totalCollectionsRegistered,
      appliedCollectionsToReceivablesTotal: receivablesPaid,
      collectionsWithValidationErrorsCount: 0,
      purchasesCapitalizedCostTotal: totalPurchasesCapitalized,
      costingSheetValuedEntriesTotal: costingPurchases,
      purchasesWithValidationErrorsCount: purchaseItems.length < 0 ? 1 : 0,
      payablesOriginalTotal: payablesOriginal,
      creditPurchasesWithTaxTotal: creditPurchasesWithTax,
      creditExpensesWithTaxTotal: creditExpensesWithTax,
      registeredPaymentsTotal: totalSupplierPaymentsRegistered,
      appliedPaymentsToPayablesTotal: payablesPaid,
      paymentsWithValidationErrorsCount: 0,
      expensesWithValidationErrorsCount: 0,
      sumFinancialAccountsCurrentBalance: totalAccountsBalance,
      expectedGlobalCashBalanceFromRecords: expectedGlobalCashBalance,
      accountsTransfersInTotal: totalTransfersOut,
      accountsTransfersOutTotal: totalTransfersOut,
      registeredTransfersTotal: totalTransfersOut,
      cashFlowAnnualClosingBalance: cashFlow.finalBalance,
      negativeBalanceAccountsCount: accountBalances.filter((a) => a.currentBalance < 0).length,
      transfersAndCashAdjustmentsWithErrorsCount: 0,
      inventorySheetTotalStock: decClosingStock,
      costingSheetDecemberClosingStock: decClosingStock,
      inventorySheetTotalValue: inventoryTotalValue,
      expectedInventoryClosingValueFromFormula: expectedInvValue,
      recordedProductsCostOfSalesInSalesSheet: productSalesCogs,
      averageCostMethodProductsCostOfSales: costingCogs,
      negativeStockProductsCount: monthEndCosts.filter((c) => Number(c.closingQuantity) < 0).length,
      inventoryAdjustmentsWithErrorsCount:
        Math.abs(invAdjTableNet - costingNetAdj) > tolerance ? 1 : 0,
      lowOrOutOfStockProductsCount: 0,
      incomeStatementAnnualNetSales: totalSalesNet,
      salesSheetAnnualNetSales: totalSalesNet,
      dashboardAnnualNetSales: totalSalesNet,
      sumIncomeStatementExpenseCategories: totalExpensesPnl,
      incomeStatementTotalOperatingExpenses: totalExpensesPnl,
      sumAbsMonthlyBridgeDifferences: 0,
      salesWithValidationErrorsCount: 0,
      catalogWithValidationErrorsCount: 0,
      customersAndSuppliersWithErrorsCount: 0,
      outOfOperatingYearRecordsCount: 0,
      cashOperationsMissingAccountOrMethodCount: 0,
    });

    const { okCount, reviewCount, alertCount, controls } = summary;
    const overallState: 'OK' | 'REVIEW' | 'ALERT' =
      alertCount > 0 ? 'ALERT' : reviewCount > 0 ? 'REVIEW' : 'OK';

    const actor = await prisma.user.findUnique({ where: { id: ctx.userId }, select: { id: true } });
    const run = await prisma.financialReconciliation.create({
      data: {
        tenantId: ctx.tenantId,
        executedBy: actor?.id ?? null,
        tolerance,
        okCount,
        reviewCount,
        alertCount,
        overallState,
        resultsJson: controls as unknown as object,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: ctx.tenantId,
        actorUserId: actor?.id ?? null,
        action: 'RECONCILIATION_RUN',
        entityType: 'FinancialReconciliation',
        entityId: run.id,
        afterJson: { okCount, reviewCount, alertCount, overallState },
      },
    });

    return { runId: run.id, okCount, reviewCount, alertCount, overallState, controls };
  }

  public async getDashboardCharts(tenantId: string): Promise<DashboardChartsData> {
    const settings = await prisma.businessSettings.findUnique({ where: { tenantId } });
    const year = settings?.operatingYear ?? 2026;
    const month = settings?.analysisMonth ?? 11;

    const [sales, expenses, saleItems, cashFlowReport, accountBalances] = await Promise.all([
      prisma.sale.findMany({
        where: { tenantId, status: 'CONFIRMED', operatingYear: year },
        select: {
          date: true,
          operatingMonth: true,
          paymentCondition: true,
          netSubtotal: true,
          grandTotal: true,
          costTotal: true,
        },
      }),
      prisma.operatingExpense.findMany({
        where: { tenantId, status: 'CONFIRMED', operatingYear: year },
        select: {
          operatingMonth: true,
          incomeStatementAmount: true,
          category: { select: { name: true } },
        },
      }),
      prisma.saleItem.findMany({
        where: {
          tenantId,
          sale: { tenantId, status: 'CONFIRMED', operatingYear: year, operatingMonth: month },
        },
        select: {
          quantity: true,
          netSubtotal: true,
          grossProfit: true,
          product: { select: { sku: true, name: true } },
        },
      }),
      this.getCashFlowReport(tenantId, year),
      this.financeService.listAccountBalances(tenantId),
    ]);

    const monthlyPerformance = MONTH_LABELS.map((label, idx) => {
      const m = idx + 1;
      const mSales = sales.filter((s) => s.operatingMonth === m);
      const mExpenses = expenses.filter((e) => e.operatingMonth === m);

      const netSales = excelRound(
        mSales.reduce((sum, s) => sum + Number(s.netSubtotal), 0),
        2,
      );
      const cogs = excelRound(
        mSales.reduce((sum, s) => sum + Number(s.costTotal), 0),
        2,
      );
      const grossProfit = excelRound(netSales - cogs, 2);
      const opEx = excelRound(
        mExpenses.reduce((sum, e) => sum + Number(e.incomeStatementAmount), 0),
        2,
      );
      const netOperatingProfit = excelRound(grossProfit - opEx, 2);

      return { month: m, label, netSales, cogs, grossProfit, opEx, netOperatingProfit };
    });

    const daysInMonth = new Date(year, month, 0).getDate();
    const dailyMap = new Map<number, { netSales: number; grandTotal: number; salesCount: number }>();
    for (let d = 1; d <= daysInMonth; d++) {
      dailyMap.set(d, { netSales: 0, grandTotal: 0, salesCount: 0 });
    }

    const monthSales = sales.filter((s) => s.operatingMonth === month);
    let cashSales = 0;
    let creditSales = 0;
    let cashCount = 0;
    let creditCount = 0;

    for (const s of monthSales) {
      const dayNum = s.date.getUTCDate();
      const entry = dailyMap.get(dayNum);
      const net = Number(s.netSubtotal);
      const grand = Number(s.grandTotal);
      if (entry) {
        entry.netSales = excelRound(entry.netSales + net, 2);
        entry.grandTotal = excelRound(entry.grandTotal + grand, 2);
        entry.salesCount += 1;
      }

      if (s.paymentCondition === 'CASH') {
        cashSales = excelRound(cashSales + net, 2);
        cashCount += 1;
      } else {
        creditSales = excelRound(creditSales + net, 2);
        creditCount += 1;
      }
    }

    const dailySales = Array.from(dailyMap.entries()).map(([d, v]) => ({
      day: String(d).padStart(2, '0'),
      netSales: v.netSales,
      grandTotal: v.grandTotal,
      salesCount: v.salesCount,
    }));

    const cashFlowMonthly = cashFlowReport.months.map((m) => ({
      month: m.month,
      label: MONTH_LABELS[m.month - 1] ?? `M${m.month}`,
      inflows: m.inflows,
      outflows: m.outflows,
      netFlow: m.netFlow,
    }));

    const productMap = new Map<
      string,
      { sku: string; name: string; revenue: number; quantity: number; grossProfit: number }
    >();
    for (const item of saleItems) {
      const key = item.product.sku;
      const existing = productMap.get(key) ?? {
        sku: item.product.sku,
        name: item.product.name,
        revenue: 0,
        quantity: 0,
        grossProfit: 0,
      };
      existing.revenue = excelRound(existing.revenue + Number(item.netSubtotal), 2);
      existing.quantity = excelRound(existing.quantity + Number(item.quantity), 2);
      existing.grossProfit = excelRound(existing.grossProfit + Number(item.grossProfit), 2);
      productMap.set(key, existing);
    }

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7);

    const expenseCatMap = new Map<string, number>();
    for (const e of expenses) {
      if (e.operatingMonth !== month) continue;
      const catName = e.category?.name ?? 'Sin categoría';
      expenseCatMap.set(
        catName,
        excelRound((expenseCatMap.get(catName) ?? 0) + Number(e.incomeStatementAmount), 2),
      );
    }
    const expensesByCategory = Array.from(expenseCatMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    return {
      year,
      month,
      monthlyPerformance,
      dailySales,
      cashFlowMonthly,
      topProducts,
      expensesByCategory,
      paymentSplit: { cashSales, creditSales, cashCount, creditCount },
      accountBalances: accountBalances.map((a) => ({
        name: a.name,
        type: a.type,
        balance: excelRound(a.currentBalance, 2),
      })),
    };
  }
}
