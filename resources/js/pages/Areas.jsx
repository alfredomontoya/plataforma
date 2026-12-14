import { useEffect, useMemo, useState } from 'react';
import api, { isCanceled } from '../lib/api';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, Input, Modal, SearchInput, Select } from '../components/ui/controls';
import { useToast } from '../components/ui/Toast';

const emptyForm = { nombre: '', sigla: '', descripcion: '', estado: true, areapadre_id: '' };

export default function Areas() {
    const { toastSuccess, toastError } = useToast();
    const [rows, setRows] = useState([]);
    const [allAreas, setAllAreas] = useState([]);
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
        api.get('/areas', {
            params: { ...(search ? { search } : {}), ...(estado !== '' ? { estado } : {}), limit: 50 },
            signal: controller.signal,
        })
            .then((r) => setRows(r.data?.data ?? []))
            .catch((err) => {
                if (isCanceled(err)) return;
                setRows([]);
                toastError('No se pudo cargar áreas.');
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, estado, refreshKey]);

    const loadOptions = async () => {
        try {
            const r = await api.get('/areas/options');
            setAllAreas(r.data?.data ?? []);
        } catch {
            setAllAreas([]);
        }
    };

    const openNew = async () => {
        await loadOptions();
        setForm({ ...emptyForm });
        setInitialForm({ ...emptyForm });
        setModal('new');
    };

    const openEdit = async (a) => {
        await loadOptions();
        const f = {
            id: a.id,
            nombre: a.nombre || '',
            sigla: a.sigla || '',
            descripcion: a.descripcion || '',
            estado: !!a.estado,
            areapadre_id: a.areapadre_id || '',
        };
        setForm(f);
        setInitialForm(f);
        setModal('edit');
    };

    const openShow = (a) => {
        setForm({ ...a, areapadre_id: a.areapadre_id || '' });
        setModal('show');
    };

    const save = async (e) => {
        e.preventDefault();
        const payload = {
            nombre: form.nombre,
            sigla: form.sigla,
            descripcion: form.descripcion || null,
            estado: !!form.estado,
            areapadre_id: form.areapadre_id || null,
        };
        try {
            if (modal === 'new') await api.post('/areas', payload);
            else await api.patch(`/areas/${form.id}`, payload);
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

    const deactivate = (a) => setConfirmDeactivate(a);

    const doDeactivate = async () => {
        const a = confirmDeactivate;
        if (!a) return;
        try {
            await api.post(`/areas/${a.id}/desactivar`);
            toastSuccess('Área desactivada.');
            setConfirmDeactivate(null);
            reload();
        } catch {
            toastError('Error al desactivar.');
        }
    };

    const parentOptions = allAreas.filter((a) => a.id !== form.id).map((a) => ({ value: a.id, label: a.sigla ? `${a.sigla} - ${a.nombre}` : a.nombre }));

    return (
        <RoleGuard allowed={['ADMIN']}>
            <div className="card space-y-4 p-5">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[16rem] flex-1">
                        <span className="mb-1 block text-sm font-medium">Buscar</span>
                        <SearchInput value={searchInput} onChange={(e) => setSearchInput(e.target.value)} onClear={clearSearch} loading={searchPending} placeholder="Nombre o sigla..." />
                    </div>
                    <Select label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Activos' }, { value: 'false', label: 'Inactivos' }]} />
                    <Button variant="secondary" onClick={openNew}>Nueva</Button>
                </div>
                <p className="text-xs text-stone-500 dark:text-wa-muted">Las áreas se usan para la numeración documental (sigla) y la asignación de usuarios.</p>
                <table className="table" aria-busy={loading}>
                    <thead>
                        <tr><th>Nombre</th><th>Sigla</th><th>Área padre</th><th>Estado</th><th>Acciones</th></tr>
                    </thead>
                    <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
                        {rows.map((a) => (
                            <tr key={a.id}>
                                <td>{a.nombre}</td>
                                <td className="font-mono">{a.sigla || '—'}</td>
                                <td>{a.padre ? (a.padre.sigla ? `${a.padre.sigla} - ${a.padre.nombre}` : a.padre.nombre) : '—'}</td>
                                <td><span className={`badge ${a.estado ? 'badge-success' : 'badge-danger'}`}>{a.estado ? 'Activo' : 'Inactivo'}</span></td>
                                <td className="whitespace-nowrap">
                                    <div className="flex gap-1">
                                        <Button size="sm" variant="secondary" onClick={() => openShow(a)}>Ver</Button>
                                        <Button size="sm" variant="secondary" onClick={() => openEdit(a)}>Editar</Button>
                                        {a.estado && <Button size="sm" variant="danger" onClick={() => deactivate(a)}>Baja</Button>}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {rows.length === 0 && (
                            <tr><td colSpan={5} className="text-sm text-stone-500 dark:text-wa-muted">{loading ? 'Cargando...' : 'Sin áreas registradas.'}</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={modal === 'new' || modal === 'edit'} onClose={closeModal} title={modal === 'new' ? 'Nueva área' : 'Editar área'}>
                <form onSubmit={save} className="space-y-3">
                    <Input label="Nombre" value={form.nombre || ''} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
                    <Input label="Sigla / Código (sin espacios)" value={form.sigla || ''} onChange={(e) => setForm({ ...form, sigla: e.target.value.toUpperCase().replace(/\s+/g, '') })} placeholder="Ej: DTIC" required />
                    <Select label="Área padre (opcional)" value={form.areapadre_id || ''} onChange={(e) => setForm({ ...form, areapadre_id: e.target.value })} options={[{ value: '', label: 'Sin área padre' }, ...parentOptions]} />
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Descripción</span>
                        <textarea className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-wa-header" rows={3} value={form.descripcion || ''} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={!!form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} /> Activo
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={closeModal}>Cancelar</Button>
                        <Button type="submit">Guardar</Button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={modal === 'show'} onClose={() => setModal(null)} title="Detalle del Área">
                <dl className="space-y-2 text-sm">
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Nombre</dt><dd>{form.nombre}</dd></div>
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Sigla</dt><dd className="font-mono">{form.sigla || '—'}</dd></div>
                    <div><dt className="font-medium text-stone-500 dark:text-wa-muted">Descripción</dt><dd>{form.descripcion || '—'}</dd></div>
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
                    <p className="text-sm text-stone-700 dark:text-wa-text">¿Desactivar el área <span className="font-semibold">"{confirmDeactivate?.nombre}"</span>?</p>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConfirmDeactivate(null)}>Cancelar</Button>
                        <Button type="button" variant="danger" onClick={doDeactivate}>Sí, desactivar</Button>
                    </div>
                </div>
            </Modal>
        </RoleGuard>
    );
}
