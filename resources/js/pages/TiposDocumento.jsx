import { useEffect, useMemo, useState } from 'react';
import api, { isCanceled } from '../lib/api';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, Input, Modal, SearchInput, Select } from '../components/ui/controls';
import { useToast } from '../components/ui/Toast';

const COLOR_OPTIONS = [
    { value: '', label: 'Sin color', dot: 'bg-stone-200' },
    { value: 'slate', label: 'Gris', dot: 'bg-slate-500' },
    { value: 'red', label: 'Rojo', dot: 'bg-red-500' },
    { value: 'orange', label: 'Naranja', dot: 'bg-orange-500' },
    { value: 'amber', label: 'Ámbar', dot: 'bg-amber-500' },
    { value: 'green', label: 'Verde', dot: 'bg-green-500' },
    { value: 'teal', label: 'Teal', dot: 'bg-teal-500' },
    { value: 'blue', label: 'Azul', dot: 'bg-blue-500' },
    { value: 'indigo', label: 'Índigo', dot: 'bg-indigo-500' },
    { value: 'violet', label: 'Violeta', dot: 'bg-violet-500' },
    { value: 'pink', label: 'Rosa', dot: 'bg-pink-500' },
];

export const TIPO_COLOR_BADGE = {
    slate: 'bg-slate-100 text-slate-800 dark:bg-slate-700/50 dark:text-slate-200',
    red: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200',
    orange: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
    green: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200',
    teal: 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200',
    blue: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200',
    indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200',
    violet: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200',
    pink: 'bg-pink-100 text-pink-800 dark:bg-pink-900/50 dark:text-pink-200',
};

// Fondo sólido por color + texto blanco: contraste garantizado en tema claro y oscuro.
export const TIPO_COLOR_HEX = {
    slate: { solid: '#475569', ring: 'rgba(71,85,105,.35)' },
    red: { solid: '#dc2626', ring: 'rgba(220,38,38,.35)' },
    orange: { solid: '#ea580c', ring: 'rgba(234,88,12,.35)' },
    amber: { solid: '#d97706', ring: 'rgba(217,119,6,.35)' },
    green: { solid: '#16a34a', ring: 'rgba(22,163,74,.35)' },
    teal: { solid: '#0d9488', ring: 'rgba(13,148,136,.35)' },
    blue: { solid: '#2563eb', ring: 'rgba(37,99,235,.35)' },
    // Compatibilidad con tipos configurados antes como "indigo": se muestran azules.
    indigo: { solid: '#2563eb', ring: 'rgba(37,99,235,.35)' },
    violet: { solid: '#7c3aed', ring: 'rgba(124,58,237,.35)' },
    pink: { solid: '#db2777', ring: 'rgba(219,39,119,.35)' },
    __fallback: { solid: '#f71f3d', ring: 'rgba(247,31,61,.35)' },
};

export function TipoBadge({ tipo }) {
    const color = tipo?.color;
    const cls = color && TIPO_COLOR_BADGE[color] ? TIPO_COLOR_BADGE[color] : 'bg-stone-100 text-stone-700 dark:bg-white/10 dark:text-wa-muted';
    return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{tipo?.sigla || '—'}</span>;
}

const emptyForm = { nombre: '', sigla: '', descripcion: '', estado: true, color: '' };

export function TiposDocumentoPanel({ embedded = false }) {
    const { toastSuccess, toastError } = useToast();
    const [rows, setRows] = useState([]);
    const { input: searchInput, setInput: setSearchInput, query: search, pending: searchPending, clear: clearSearch } = useDebouncedSearch();
    const [estado, setEstado] = useState('');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [initialForm, setInitialForm] = useState(emptyForm);
    const [loading, setLoading] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
    const [confirmDeactivate, setConfirmDeactivate] = useState(null);

    const reload = () => setRefreshKey((k) => k + 1);
    const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initialForm), [form, initialForm]);

    const closeModal = () => {
        if ((modal === 'new' || modal === 'edit') && isDirty) {
            setConfirmDiscardOpen(true);
            return;
        }
        setModal(null);
    };

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        api.get('/tipo-documentos', {
            params: { ...(search ? { search } : {}), ...(estado !== '' ? { estado } : {}), limit: 50 },
            signal: controller.signal,
        })
            .then((r) => setRows(r.data?.data ?? []))
            .catch((err) => {
                if (isCanceled(err)) return;
                setRows([]);
                toastError('No se pudo cargar tipos de documento.');
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, estado, refreshKey]);

    const openNew = () => {
        setForm({ ...emptyForm });
        setInitialForm({ ...emptyForm });
        setModal('new');
    };

    const openEdit = (t) => {
        const f = { id: t.id, nombre: t.nombre || '', sigla: t.sigla || '', descripcion: t.descripcion || '', estado: !!t.estado, color: t.color || '' };
        setForm(f);
        setInitialForm(f);
        setModal('edit');
    };

    const save = async (e) => {
        e.preventDefault();
        const payload = { nombre: form.nombre, sigla: form.sigla, descripcion: form.descripcion || null, estado: !!form.estado, color: form.color || null };
        try {
            if (modal === 'new') await api.post('/tipo-documentos', payload);
            else await api.patch(`/tipo-documentos/${form.id}`, payload);
            toastSuccess('Guardado.');
            setInitialForm(form);
            setModal(null);
            reload();
        } catch (err) {
            const details = err.response?.data?.details;
            const msg = details ? Object.values(details).flat().join(' ') : (err.response?.data?.error || 'Error al guardar.');
            toastError(msg);
        }
    };

    const deactivate = (t) => setConfirmDeactivate(t);

    const doDeactivate = async () => {
        const t = confirmDeactivate;
        if (!t) return;
        try {
            await api.post(`/tipo-documentos/${t.id}/desactivar`);
            toastSuccess('Tipo de documento desactivado.');
            setConfirmDeactivate(null);
            reload();
        } catch {
            toastError('No se pudo desactivar.');
        }
    };

    const setDefault = async (t) => {
        try {
            await api.patch(`/tipo-documentos/${t.id}/default`);
            toastSuccess(`"${t.nombre}" marcado como predeterminado.`);
            reload();
        } catch (err) {
            toastError(err.response?.data?.error || 'No se pudo establecer como predeterminado.');
        }
    };

    return (
        <RoleGuard allowed={['ADMIN']}>
            <div className="card space-y-4 p-5">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[16rem] flex-1">
                        <span className="mb-1 block text-sm font-medium">Buscar</span>
                        <SearchInput value={searchInput} onChange={(e) => setSearchInput(e.target.value)} onClear={clearSearch} loading={searchPending} placeholder="Nombre o sigla..." />
                    </div>
                    <Select label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Activos' }, { value: 'false', label: 'Inactivos' }]} />
                    <Button variant="secondary" onClick={openNew}>Nuevo</Button>
                </div>
                <p className="text-xs text-stone-500 dark:text-wa-muted">Ejemplos: Comunicaciones Internas (CI), Oficios (OF). Solo los tipos activos se ofrecen en flujos nuevos.</p>
                <table className="table" aria-busy={loading}>
                    <thead>
                        <tr><th>Nombre</th><th>Sigla</th><th>Descripción</th><th>Estado</th><th>Predeterminado</th><th>Acciones</th></tr>
                    </thead>
                    <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
                        {rows.map((t) => (
                            <tr key={t.id}>
                                <td>{t.nombre}</td>
                                <td><TipoBadge tipo={t} /></td>
                                <td className="max-w-[24rem] truncate">{t.descripcion || '—'}</td>
                                <td><span className={`badge ${t.estado ? 'badge-success' : 'badge-danger'}`}>{t.estado ? 'Activo' : 'Inactivo'}</span></td>
                                <td>
                                    {t.es_predeterminado
                                        ? <span className="badge badge-primary">Predeterminado</span>
                                        : <span className="text-xs text-stone-400 dark:text-wa-muted">—</span>}
                                </td>
                                <td className="whitespace-nowrap">
                                    <div className="flex gap-1">
                                        <Button size="sm" variant="secondary" onClick={() => { setForm(t); setModal('show'); }}>Ver</Button>
                                        <Button size="sm" variant="secondary" onClick={() => openEdit(t)}>Editar</Button>
                                        {t.estado && !t.es_predeterminado && <Button size="sm" variant="secondary" onClick={() => setDefault(t)}>Predeterminar</Button>}
                                        {t.estado && <Button size="sm" variant="danger" onClick={() => deactivate(t)}>Baja</Button>}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {rows.length === 0 && (
                            <tr><td colSpan={6} className="text-sm text-stone-500 dark:text-wa-muted">{loading ? 'Cargando...' : 'Sin tipos de documento registrados.'}</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={modal === 'new' || modal === 'edit'} onClose={closeModal} title={modal === 'new' ? 'Nuevo tipo de documento' : 'Editar tipo de documento'}>
                <form onSubmit={save} className="space-y-3">
                    <Input label="Nombre" value={form.nombre || ''} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
                    <Input label="Sigla / Código (sin espacios)" value={form.sigla || ''} onChange={(e) => setForm({ ...form, sigla: e.target.value.toUpperCase().replace(/\s+/g, '') })} placeholder="Ej: CI" required />
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Descripción</span>
                        <textarea className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-wa-header" rows={3} value={form.descripcion || ''} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
                    </label>
                    <div>
                        <span className="mb-2 block text-sm font-medium">Color (para identificar el tipo)</span>
                        <div className="flex flex-wrap gap-2">
                            {COLOR_OPTIONS.map((c) => {
                                const selected = (form.color || '') === c.value;
                                return (
                                    <button
                                        key={c.value || 'none'}
                                        type="button"
                                        title={c.label}
                                        onClick={() => setForm({ ...form, color: c.value })}
                                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${selected ? 'border-primary-500 ring-2 ring-primary-200 dark:ring-primary-900/50' : 'border-stone-200 hover:border-stone-400 dark:border-white/10'}`}
                                    >
                                        <span className={`h-3.5 w-3.5 rounded-full border border-black/10 ${c.dot}`} />
                                        <span>{c.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <p className="mt-1 text-xs text-stone-500 dark:text-wa-muted">Se usa como distintivo visual en el listado de documentos.</p>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={!!form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} /> Activo
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={closeModal}>Cancelar</Button>
                        <Button type="submit">Guardar</Button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={modal === 'show'} onClose={() => setModal(null)} title="Detalle del tipo de documento">
                <dl className="space-y-2 text-sm">
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Nombre</dt><dd>{form.nombre}</dd></div>
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Sigla</dt><dd><TipoBadge tipo={form} /></dd></div>
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Descripción</dt><dd>{form.descripcion || '—'}</dd></div>
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Color</dt><dd>{COLOR_OPTIONS.find((c) => c.value === (form.color || ''))?.label || 'Sin color'}</dd></div>
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Estado</dt><dd>{form.estado ? 'Activo' : 'Inactivo'}</dd></div>
                </dl>
            </Modal>

            <Modal isOpen={confirmDiscardOpen} onClose={() => setConfirmDiscardOpen(false)} title="Cambios sin guardar">
                <div className="space-y-4">
                    <p className="text-sm text-stone-700 dark:text-wa-text">Tiene cambios sin guardar. ¿Desea salir sin guardar?</p>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConfirmDiscardOpen(false)}>Seguir editando</Button>
                        <Button type="button" variant="danger" onClick={() => { setConfirmDiscardOpen(false); setModal(null); }}>Salir sin guardar</Button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={!!confirmDeactivate} onClose={() => setConfirmDeactivate(null)} title="Confirmar baja">
                <div className="space-y-4">
                    <p className="text-sm text-stone-700 dark:text-wa-text">
                        ¿Desactivar el tipo <span className="font-semibold">"{confirmDeactivate?.nombre}"</span>? No se borrará el historial.
                    </p>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConfirmDeactivate(null)}>Cancelar</Button>
                        <Button type="button" variant="danger" onClick={doDeactivate}>Sí, desactivar</Button>
                    </div>
                </div>
            </Modal>
        </RoleGuard>
    );
}


export default function TiposDocumento() {
    return <TiposDocumentoPanel />;
}
