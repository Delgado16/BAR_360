'use client';

import React, { useRef, useState, useTransition } from 'react';
import {
  createSupplierAction,
  toggleSupplierStatusAction,
  updateSupplierAction,
} from '@/app/(tenant)/[tenantSlug]/actions';

export interface SupplierRow {
  id: string;
  code: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  suppliedInfo: string | null;
  status: string;
}

export function SuppliersClient({
  tenantSlug,
  suppliers,
}: {
  tenantSlug: string;
  suppliers: SupplierRow[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement | null>(null);

  async function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = editingSupplier
        ? await updateSupplierAction(tenantSlug, editingSupplier.id, formData)
        : await createSupplierAction(tenantSlug, formData);
      setFeedback(res);
      if (res.ok) {
        setShowForm(false);
        setEditingSupplier(null);
      }
    });
  }

  function handleEdit(supplier: SupplierRow) {
    setFeedback(null);
    setEditingSupplier(supplier);
    setShowForm(true);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function handleToggleStatus(supplier: SupplierRow) {
    const nextStatus = supplier.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    startTransition(async () => {
      const res = await toggleSupplierStatusAction(tenantSlug, supplier.id, nextStatus);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Proveedores</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Directorio de proveedores conectado a PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            if (showForm) {
              setShowForm(false);
              setEditingSupplier(null);
            } else {
              setEditingSupplier(null);
              setShowForm(true);
            }
          }}
          className="inline-flex items-center px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          {showForm ? 'Cerrar Formulario' : '+ Nuevo Proveedor'}
        </button>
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

      {showForm && (
        <form
          ref={formRef}
          key={editingSupplier?.id ?? 'new'}
          action={handleSubmit}
          className="scroll-mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-semibold">
            {editingSupplier ? `Editar Proveedor: ${editingSupplier.code}` : 'Registrar Proveedor'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
              <input
                name="name"
                required
                defaultValue={editingSupplier?.name ?? ''}
                placeholder="Ej. Cervecería Nacional"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Código (opcional, se autogenera)
              </label>
              <input
                name="code"
                defaultValue={editingSupplier?.code ?? ''}
                placeholder="Ej. PRV-001"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contacto</label>
              <input
                name="contactName"
                defaultValue={editingSupplier?.contactName ?? ''}
                placeholder="Nombre del vendedor"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Teléfono</label>
              <input
                name="phone"
                defaultValue={editingSupplier?.phone ?? ''}
                placeholder="Ej. 2255-0000"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Correo</label>
              <input
                name="email"
                type="email"
                defaultValue={editingSupplier?.email ?? ''}
                placeholder="ventas@proveedor.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Qué suministra</label>
              <input
                name="suppliedInfo"
                defaultValue={editingSupplier?.suppliedInfo ?? ''}
                placeholder="Ej. Bebidas y envases"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingSupplier(null);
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
              {isPending ? 'Guardando...' : editingSupplier ? 'Guardar Cambios' : 'Guardar Proveedor'}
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
                <th className="px-4 py-3">Proveedor</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">Suministra</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No hay proveedores registrados. Haz clic en &quot;+ Nuevo Proveedor&quot;.
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => {
                  const isActive = s.status === 'ACTIVE';
                  return (
                    <tr
                      key={s.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                        isActive ? '' : 'opacity-65'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-blue-600">{s.code}</td>
                      <td className="px-4 py-3 font-medium">{s.name}</td>
                      <td className="px-4 py-3">{s.contactName ?? '—'}</td>
                      <td className="px-4 py-3">{s.phone ?? '—'}</td>
                      <td className="px-4 py-3">{s.suppliedInfo ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleEdit(s)}
                            className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-xs font-medium disabled:opacity-50"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleToggleStatus(s)}
                            className={`px-2.5 py-1 rounded text-xs font-medium disabled:opacity-50 ${
                              isActive
                                ? 'border border-amber-300 text-amber-800 hover:bg-amber-50'
                                : 'border border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                            }`}
                          >
                            {isActive ? 'Inhabilitar' : 'Habilitar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
