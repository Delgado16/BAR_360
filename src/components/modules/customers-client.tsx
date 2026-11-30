'use client';

import React, { useRef, useState, useTransition } from 'react';
import {
  createCustomerAction,
  toggleCustomerStatusAction,
  updateCustomerAction,
} from '@/app/(tenant)/[tenantSlug]/actions';

export interface CustomerRow {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  email: string | null;
  customerType: string;
  creditDays: number | null;
  status: string;
}

export function CustomersClient({
  tenantSlug,
  customers,
}: {
  tenantSlug: string;
  customers: CustomerRow[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement | null>(null);

  async function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = editingCustomer
        ? await updateCustomerAction(tenantSlug, editingCustomer.id, formData)
        : await createCustomerAction(tenantSlug, formData);
      setFeedback(res);
      if (res.ok) {
        setShowForm(false);
        setEditingCustomer(null);
      }
    });
  }

  function handleEdit(customer: CustomerRow) {
    setFeedback(null);
    setEditingCustomer(customer);
    setShowForm(true);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function handleToggleStatus(customer: CustomerRow) {
    const nextStatus = customer.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    startTransition(async () => {
      const res = await toggleCustomerStatusAction(tenantSlug, customer.id, nextStatus);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Clientes</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Directorio real conectado a PostgreSQL. El nombre es obligatorio; teléfono y correo son opcionales.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            if (showForm) {
              setShowForm(false);
              setEditingCustomer(null);
            } else {
              setEditingCustomer(null);
              setShowForm(true);
            }
          }}
          className="inline-flex items-center px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          {showForm ? 'Cerrar Formulario' : '+ Nuevo Cliente'}
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-sm ${feedback.ok
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-red-200 bg-red-50 text-red-800'
            }`}
        >
          {feedback.message}
        </div>
      )}

      {showForm && (
        <form
          ref={formRef}
          key={editingCustomer?.id ?? 'new'}
          action={handleSubmit}
          className="scroll-mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-semibold">
            {editingCustomer ? `Editar Cliente: ${editingCustomer.code}` : 'Registrar Cliente'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
              <input
                name="name"
                required
                defaultValue={editingCustomer?.name ?? ''}
                placeholder="Ej. Hotel Colonial"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Código (opcional, se autogenera)
              </label>
              <input
                name="code"
                defaultValue={editingCustomer?.code ?? ''}
                placeholder="Ej. CLI-002"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Teléfono</label>
              <input
                name="phone"
                defaultValue={editingCustomer?.phone ?? ''}
                placeholder="Ej. 8888-0000"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Correo</label>
              <input
                name="email"
                type="email"
                defaultValue={editingCustomer?.email ?? ''}
                placeholder="cliente@correo.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Días de Crédito</label>
              <input
                name="creditDays"
                type="number"
                min="0"
                step="1"
                defaultValue={editingCustomer?.creditDays !== null && editingCustomer?.creditDays !== undefined ? String(editingCustomer.creditDays) : ''}
                placeholder="Ej. 15"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingCustomer(null);
              }}
              className="px-4 py-2 rounded-md border border-slate-300 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              {isPending ? 'Guardando...' : editingCustomer ? 'Guardar Cambios' : 'Guardar Cliente'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-xs uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {customers.map((c) => {
                const isActive = c.status === 'ACTIVE';
                const isWalkin = c.customerType === 'GENERIC';
                return (
                  <tr
                    key={c.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isActive ? '' : 'opacity-65'
                      }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-blue-600">{c.code}</td>
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3">{c.customerType}</td>
                    <td className="px-4 py-3">{c.phone ?? '—'}</td>
                    <td className="px-4 py-3">{c.email ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                          }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleEdit(c)}
                          className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-xs font-medium disabled:opacity-50"
                        >
                          Editar
                        </button>
                        {!isWalkin && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleToggleStatus(c)}
                            className={`px-2.5 py-1 rounded text-xs font-medium disabled:opacity-50 ${isActive
                              ? 'border border-amber-300 text-amber-800 hover:bg-amber-50'
                              : 'border border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                              }`}
                          >
                            {isActive ? 'Inhabilitar' : 'Habilitar'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
