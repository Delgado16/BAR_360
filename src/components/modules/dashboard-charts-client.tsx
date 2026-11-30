'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardChartsData } from '@/application/services/intelligence-pg.service';

interface DashboardChartsClientProps {
  currencySymbol: string;
  data: DashboardChartsData;
}

const PALETTE = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
  '#64748b', // slate
];

function formatMoney(sym: string, value: number): string {
  return `${sym} ${value.toLocaleString('es-NI', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return `${value}`;
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="h-64 flex items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
      {message}
    </div>
  );
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'rgba(15, 23, 42, 0.95)',
  border: '1px solid rgba(51, 65, 85, 0.8)',
  borderRadius: '0.5rem',
  color: '#f8fafc',
  fontSize: '12px',
};

export function DashboardChartsClient({ currencySymbol: sym, data }: DashboardChartsClientProps) {
  const hasMonthlySales = data.monthlyPerformance.some((m) => m.netSales > 0 || m.opEx > 0);
  const hasCashFlow = data.cashFlowMonthly.some((m) => m.inflows > 0 || m.outflows > 0);
  const hasDailySales = data.dailySales.some((d) => d.netSales > 0);
  const hasTopProducts = data.topProducts.length > 0;
  const hasExpensesByCategory = data.expensesByCategory.length > 0;
  const totalExpensesMonth = data.expensesByCategory.reduce((s, e) => s + e.amount, 0);

  const paymentData = [
    { name: `Contado (${data.paymentSplit.cashCount})`, value: data.paymentSplit.cashSales },
    { name: `Crédito (${data.paymentSplit.creditCount})`, value: data.paymentSplit.creditSales },
  ].filter((p) => p.value > 0);

  return (
    <section className="space-y-6" aria-label="Gráficas financieras y operativas">
      {/* Fila 1: Desempeño Anual y Flujo de Caja */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title={`Desempeño Mensual (${data.year})`}
          subtitle="Comparativa de ventas netas, utilidad bruta y gastos operativos por mes"
        >
          {hasMonthlySales ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlyPerformance} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tickFormatter={formatCompact} tick={{ fontSize: 11, fill: '#94a3b8' }} width={48} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number, name: string) => [formatMoney(sym, val), name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="netSales"
                    name="Ventas Netas"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradSales)"
                  />
                  <Area
                    type="monotone"
                    dataKey="grossProfit"
                    name="Utilidad Bruta"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradProfit)"
                  />
                  <Area
                    type="monotone"
                    dataKey="opEx"
                    name="Gastos Operativos"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="Sin ventas ni gastos registrados en el año operativo." />
          )}
        </ChartCard>

        <ChartCard
          title={`Flujo de Caja Mensual (${data.year})`}
          subtitle="Entradas vs. salidas de efectivo y bancos (excluye transferencias internas)"
        >
          {hasCashFlow ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.cashFlowMonthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tickFormatter={formatCompact} tick={{ fontSize: 11, fill: '#94a3b8' }} width={48} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number, name: string) => [formatMoney(sym, val), name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="inflows" name="Entradas" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outflows" name="Salidas" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="Sin movimientos de caja registrados en el año operativo." />
          )}
        </ChartCard>
      </div>

      {/* Fila 2: Ventas Diarias del Mes y Top Productos */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title={`Ventas Diarias (${String(data.month).padStart(2, '0')}/${data.year})`}
          subtitle="Ventas netas por día calendario durante el mes de análisis"
        >
          {hasDailySales ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailySales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94a3b8' }} interval={1} />
                  <YAxis tickFormatter={formatCompact} tick={{ fontSize: 11, fill: '#94a3b8' }} width={48} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(label) => `Día ${label}/${String(data.month).padStart(2, '0')}`}
                    formatter={(val: number, name: string) => [
                      name === 'Facturas' ? val : formatMoney(sym, val),
                      name,
                    ]}
                  />
                  <Bar dataKey="netSales" name="Ventas Netas" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No hay ventas confirmadas en el mes seleccionado." />
          )}
        </ChartCard>

        <ChartCard
          title={`Top Productos por Ingresos (${String(data.month).padStart(2, '0')}/${data.year})`}
          subtitle="Productos y servicios con mayor facturación neta en el mes"
        >
          {hasTopProducts ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.topProducts}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis type="number" tickFormatter={formatCompact} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number, name: string) => [formatMoney(sym, val), name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="revenue" name="Venta Neta" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="grossProfit" name="Utilidad Bruta" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No hay ítems vendidos en el mes seleccionado." />
          )}
        </ChartCard>
      </div>

      {/* Fila 3: Gastos por Categoría, Contado vs Crédito, Saldos por Cuenta */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title={`Gastos por Categoría (${String(data.month).padStart(2, '0')}/${data.year})`}
          subtitle="Distribución porcentual de gastos operativos del mes"
        >
          {hasExpensesByCategory ? (
            <div className="h-64 w-full flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.expensesByCategory}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {data.expensesByCategory.map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: number) => [
                        `${formatMoney(sym, val)} (${totalExpensesMonth > 0 ? ((val / totalExpensesMonth) * 100).toFixed(1) : 0}%)`,
                        'Monto',
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <EmptyChartState message="Sin gastos operativos registrados en el mes." />
          )}
        </ChartCard>

        <ChartCard
          title="Ventas Contado vs. Crédito"
          subtitle={`Composición de ventas netas en ${String(data.month).padStart(2, '0')}/${data.year}`}
        >
          {paymentData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    <Cell fill="#10b981" />
                    <Cell fill="#f59e0b" />
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number) => [formatMoney(sym, val), 'Ventas Netas']}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="Sin ventas confirmadas en el mes seleccionado." />
          )}
        </ChartCard>

        <ChartCard
          title="Saldos en Caja y Bancos"
          subtitle="Disponibilidad actual por cuenta financiera activa"
        >
          {data.accountBalances.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.accountBalances}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)}
                  />
                  <YAxis tickFormatter={formatCompact} tick={{ fontSize: 11, fill: '#94a3b8' }} width={48} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number) => [formatMoney(sym, val), 'Saldo']}
                  />
                  <Bar dataKey="balance" name="Saldo Actual" radius={[4, 4, 0, 0]}>
                    {data.accountBalances.map((acc, i) => (
                      <Cell key={i} fill={acc.type === 'CASH' ? '#06b6d4' : '#3b82f6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No hay cuentas financieras activas." />
          )}
        </ChartCard>
      </div>
    </section>
  );
}
