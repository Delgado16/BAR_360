'use client';

import React, { useState, useTransition } from 'react';
import { Database, Download } from 'lucide-react';
import {
  exportTenantBackupAction,
  updateBusinessSettingsAction,
} from '@/app/(tenant)/[tenantSlug]/actions';

export function SettingsClient({
  tenantSlug,
  initial,
}: {
  tenantSlug: string;
  initial: {
    tradeName: string;
    currencyCode: string;
    currencySymbol: string;
    operatingYear: number;
    analysisMonth: number;
    taxTreatment: 'RECOVERABLE' | 'NON_RECOVERABLE';
    allowNegativeStock: boolean;
  };
}) {
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isBackupPending, startBackupTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateBusinessSettingsAction(tenantSlug, formData);
      setFeedback(res);
    });
  }

  function handleDownloadBackup() {
    setBackupFeedback(null);
    startBackupTransition(async () => {
      const res = await exportTenantBackupAction(tenantSlug);
      if (!res.ok || !res.content || !res.filename) {
        setBackupFeedback({ ok: false, message: res.message });
        return;
      }

      const blob = new Blob([res.content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = res.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      setBackupFeedback({
        ok: true,
        message: `${res.message} Archivo descargado: ${res.filename}`,
      });
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Configuración del Negocio
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Parámetros fiscales, período de análisis y políticas de inventario en PostgreSQL.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-sm ${
            feedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <form
        action={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4 max-w-2xl"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Nombre Comercial *</label>
          <input
            name="tradeName"
            required
            defaultValue={initial.tradeName}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Moneda</label>
            <input
              disabled
              value={`${initial.currencyCode} (${initial.currencySymbol})`}
              className="w-full rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Año Operativo</label>
            <input
              name="operatingYear"
              type="number"
              min={2020}
              max={2035}
              defaultValue={initial.operatingYear}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Mes de Análisis (1-12)</label>
            <input
              name="analysisMonth"
              type="number"
              min={1}
              max={12}
              defaultValue={initial.analysisMonth}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Tratamiento del Impuesto en Compras y Gastos
          </label>
          <select
            name="taxTreatment"
            defaultValue={initial.taxTreatment}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="RECOVERABLE">Recuperable (No se suma al costo de inventario)</option>
            <option value="NON_RECOVERABLE">No Recuperable (Se capitaliza al costo)</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="allowNegativeStock"
            defaultChecked={initial.allowNegativeStock}
            className="rounded border-slate-300"
          />
          Permitir ventas con stock negativo (no recomendado)
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending}
            className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {isPending ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4 max-w-2xl">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2.5 text-slate-700 dark:text-slate-200">
            <Database className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Respaldo de Base de Datos
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Genera y descarga una copia de seguridad completa en formato JSON con todos los
              registros de tu negocio: configuración, catálogos, productos, inventario, clientes,
              proveedores, ventas, compras, gastos, cuentas por cobrar/pagar, caja y conciliaciones.
            </p>
          </div>
        </div>

        {backupFeedback && (
          <div
            className={`rounded-md border px-4 py-2.5 text-sm ${
              backupFeedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {backupFeedback.message}
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={isBackupPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {isBackupPending ? 'Generando respaldo...' : 'Generar y Descargar Respaldo (.json)'}
          </button>
        </div>
      </div>
    </div>
  );
}
