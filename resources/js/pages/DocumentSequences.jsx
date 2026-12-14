import { useEffect, useMemo, useState } from 'react';
import api, { isCanceled, isUnauthorized } from '../lib/api';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, Input, Modal, Select } from '../components/ui/controls';
import { useToast } from '../components/ui/Toast';

const currentYearValue = () => String(new Date().getFullYear());

const emptyForm = (year = currentYearValue()) => ({
    area_id: '',
    document_type_id: '',
    year,
    next_number: '1',
    reason: '',
});

export function DocumentSequencesPanel() {
    const { toastSuccess, toastError } = useToast();
    const [areas, setAreas] = useState([]);
    const [tipos, setTipos] = useState([]);
    const [rows, setRows] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingAdj, setLoadingAdj] = useState(false);
    const [filters, setFilters] = useState({ area_id: '', document_type_id: '', year: currentYearValue() });
    const [selected, setSelected] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [confirmAdjustOpen, setConfirmAdjustOpen] = useState(false);
    const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
    const [form, setForm] = useState(emptyForm());
    const [initialForm, setInitialForm] = useState(emptyForm());
    const [preview, setPreview] = useState(null);
    const [saving, setSaving] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    const reload = () => setRefreshKey((k) => k + 1);
    const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initialForm), [form, initialForm]);

    useEffect(() => {
        api.get('/areas/options').then((r) => setAreas(r.data?.data ?? [])).catch(() => setAreas([]));
        api.get('/tipo-documentos/options', { params: { only_active: false } }).then((r) => setTipos(r.data?.data ?? [])).catch(() => setTipos([]));
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        api.get('/document-sequences', {
            params: {
                ...(filters.area_id ? { area_id: filters.area_id } : {}),
                ...(filters.document_type_id ? { document_type_id: filters.document_type_id } : {}),
                ...(filters.year ? { year: filters.year } : {}),
            },
            signal: controller.signal,
        })
            .then((r) => {
                const data = r.data?.data ?? [];
                setRows(data);
                setSelected((prev) => {
                    if (!prev) return null;
                    return data.find((x) => x.id === prev.id) || null;
                });
            })
            .catch((err) => {
                if (isCanceled(err) || isUnauthorized(err)) return;
                setRows([]);
                toastError('No se pudieron cargar secuencias.');
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters.area_id, filters.document_type_id, filters.year, refreshKey]);

    useEffect(() => {
        if (!selected?.area_id || !selected?.document_type_id || !selected?.year) {
            setAdjustments([]);
            return;
        }
        const controller = new AbortController();
        setLoadingAdj(true);
        api.get('/document-sequences/adjustments', {
            params: {
                area_id: selected.area_id,
                document_type_id: selected.document_type_id,
                year: selected.year,
                limit: 50,
            },
            signal: controller.signal,
        })
            .then((r) => setAdjustments(r.data?.data ?? []))
            .catch((err) => { if (isCanceled(err) || isUnauthorized(err)) return; setAdjustments([]); })
            .finally(() => { if (!controller.signal.aborted) setLoadingAdj(false); });
        return () => controller.abort();
    }, [selected?.id, selected?.area_id, selected?.document_type_id, selected?.year, refreshKey]);

    const refreshPreview = async (nextForm) => {
        const f = nextForm || form;
        if (!f.area_id || !f.document_type_id || !f.year) { setPreview(null); return; }
        try {
            const r = await api.get('/document-sequences/preview', {
                params: { area_id: f.area_id, document_type_id: f.document_type_id, year: f.year },
            });
            setPreview(r.data?.data ?? null);
        } catch {
            setPreview(null);
        }
    };

    const openNew = () => {
        const base = emptyForm(filters.year || currentYearValue());
        if (filters.area_id) base.area_id = filters.area_id;
        if (filters.document_type_id) base.document_type_id = filters.document_type_id;
        setForm(base);
        setInitialForm(base);
        setPreview(null);
        setModalOpen(true);
        if (base.area_id && base.document_type_id && base.year) void refreshPreview(base);
    };

    const openAdjustSelected = () => {
        if (!selected) return;
        const base = {
            area_id: selected.area_id || '',
            document_type_id: selected.document_type_id || '',
            year: String(selected.year || currentYearValue()),
            next_number: '1',
            reason: '',
        };
        setForm(base);
        setInitialForm(base);
        setPreview(null);
        setModalOpen(true);
        void refreshPreview(base);
    };

    const requestCloseModal = () => {
        if (saving) return;
        if (isDirty) { setConfirmDiscardOpen(true); return; }
        setModalOpen(false);
        setPreview(null);
    };

    const onFieldChange = (patch) => {
        const next = { ...form, ...patch };
        setForm(next);
        if (('area_id' in patch) || ('document_type_id' in patch) || ('year' in patch)) {
            void refreshPreview(next);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        setConfirmAdjustOpen(true);
    };

    const doAdjust = async () => {
        setConfirmAdjustOpen(false);
        setSaving(true);
        try {
            const r = await api.post('/document-sequences/adjust', {
                area_id: form.area_id,
                document_type_id: form.document_type_id,
                year: Number(form.year),
                next_number: Number(form.next_number),
                reason: form.reason,
            });
            const result = r.data.data;
            const next = result?.sequence?.last_number != null
                ? Number(result.sequence.last_number) + 1
                : Number(form.next_number);
            toastSuccess(`Secuencia ajustada. Próximo correlativo: ${next}.`);
            if (result?.warning) toastError(result.warning);
            setModalOpen(false);
            setInitialForm(form);
            // seleccionar la secuencia creada/ajustada tras recargar
            const target = { area_id: form.area_id, document_type_id: form.document_type_id, year: Number(form.year) };
            setRefreshKey((k) => k + 1);
            // optimistic selection hint
            setSelected((prev) => prev && prev.area_id === target.area_id && prev.document_type_id === target.document_type_id && Number(prev.year) === target.year ? prev : { ...prev, ...target, id: null });
            // reload will reconcile; also fetch list once to set selected by keys
            setTimeout(async () => {
                try {
                    const rr = await api.get('/document-sequences', { params: { year: target.year } });
                    const list = rr.data?.data ?? [];
                    const found = list.find((x) => x.area_id === target.area_id && x.document_type_id === target.document_type_id && Number(x.year) === Number(target.year));
                    if (found) setSelected(found);
                } catch { /* ignore */ }
            }, 0);
        } catch (err) {
            const details = err.response?.data?.details;
            const msg = details ? Object.values(details).flat().join(' ') : (err.response?.data?.error || 'No se pudo ajustar la secuencia.');
            toastError(msg);
        } finally {
            setSaving(false);
        }
    };

    const areaOptions = [{ value: '', label: 'Todas las áreas' }, ...areas.map((a) => ({ value: a.id, label: `${a.nombre} (${a.sigla || 's/sigla'})${a.estado ? '' : ' [inactiva]'}` }))];
    const tipoOptions = [{ value: '', label: 'Todos los tipos' }, ...tipos.map((t) => ({ value: t.id, label: `${t.nombre} (${t.sigla})${t.estado ? '' : ' [inactivo]'}` }))];
    const areaSelectOptions = [{ value: '', label: 'Seleccione un área' }, ...areas.map((a) => ({ value: a.id, label: `${a.nombre} (${a.sigla || 's/sigla'})${a.estado ? '' : ' [inactiva]'}` }))];
    const tipoSelectOptions = [{ value: '', label: 'Seleccione un tipo' }, ...tipos.map((t) => ({ value: t.id, label: `${t.nombre} (${t.sigla})${t.estado ? '' : ' [inactivo]'}` }))];

    const selectedIsExisting = rows.some((r) => r.area_id === form.area_id && r.document_type_id === form.document_type_id && String(r.year) === String(form.year));
    const selectedCode = selected ? ((selected.area?.sigla && selected.tipo_documento?.sigla) ? `${selected.area.sigla}.${selected.tipo_documento.sigla}.${String((selected.last_number ?? 0) + 1).padStart(3, '0')}/${selected.year}` : '—') : '—';

    return (
        <RoleGuard allowed={['ADMIN']}>
            <div className="space-y-4">
                <div className="card space-y-4 p-5">
                    <div className="flex flex-wrap items-start gap-3">
                        <div className="min-w-0 flex-1">
                            <h2 className="text-base font-semibold">Secuencias de documentos</h2>
                            <p className="text-xs text-stone-500 dark:text-wa-muted">
                                Seleccione una secuencia para ver su detalle y el historial de reinicios/ajustes. La creación o ajuste se realiza mediante modal.
                            </p>
                        </div>
                        <div className="ml-auto">
                            <Button onClick={openNew}>Nueva secuencia</Button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                        <Select label="Filtrar por área" value={filters.area_id} onChange={(e) => setFilters((f) => ({ ...f, area_id: e.target.value }))} options={areaOptions} />
                        <Select label="Filtrar por tipo" value={filters.document_type_id} onChange={(e) => setFilters((f) => ({ ...f, document_type_id: e.target.value }))} options={tipoOptions} />
                        <Input label="Filtrar por año" type="number" min="2000" max="2100" value={filters.year} onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value }))} />
                    </div>

                    <div className="overflow-auto">
                        <table className="table" aria-busy={loading}>
                            <thead>
                                <tr><th>Área</th><th>Tipo</th><th>Año</th><th>Último número</th><th>Próximo</th><th>Vista previa</th><th>Acción</th></tr>
                            </thead>
                            <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
                                {rows.map((r) => {
                                    const next = (r.last_number ?? 0) + 1;
                                    const code = (r.area?.sigla && r.tipo_documento?.sigla) ? `${r.area.sigla}.${r.tipo_documento.sigla}.${String(next).padStart(3, '0')}/${r.year}` : '—';
                                    const active = selected?.id === r.id;
                                    return (
                                        <tr key={r.id} className={active ? 'bg-primary-50/60 dark:bg-primary-900/10' : ''}>
                                            <td>{r.area?.nombre || '—'} <span className="text-xs text-stone-500">({r.area?.sigla || 's/sigla'})</span></td>
                                            <td>{r.tipo_documento?.nombre || '—'} <span className="text-xs text-stone-500">({r.tipo_documento?.sigla || 's/sigla'})</span></td>
                                            <td className="font-mono">{r.year}</td>
                                            <td className="font-mono">{r.last_number}</td>
                                            <td className="font-mono">{next}</td>
                                            <td className="font-mono text-xs">{code}</td>
                                            <td>
                                                <Button size="sm" variant="secondary" onClick={() => setSelected(r)}>{active ? 'Seleccionada' : 'Ver detalle'}</Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {rows.length === 0 && (
                                    <tr><td colSpan={7} className="text-sm text-stone-500 dark:text-wa-muted">{loading ? 'Cargando...' : 'No hay secuencias para los filtros. Cree una nueva secuencia con el botón superior.'}</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="card space-y-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 className="text-base font-semibold">Detalle de secuencia</h2>
                            <p className="text-xs text-stone-500 dark:text-wa-muted">
                                {selected ? 'Información de la secuencia seleccionada y su historial de reinicios/ajustes.' : 'Seleccione una secuencia del listado para ver su detalle y reinicios.'}
                            </p>
                        </div>
                        {selected && (
                            <Button variant="secondary" onClick={openAdjustSelected}>Ajustar / reiniciar correlativo</Button>
                        )}
                    </div>

                    {selected ? (
                        <>
                            <div className="grid grid-cols-1 gap-3 rounded-lg bg-stone-50 px-4 py-3 text-sm dark:bg-white/5 sm:grid-cols-2 xl:grid-cols-3">
                                <div><span className="text-stone-500 dark:text-wa-muted">Área:</span> <span className="font-medium">{selected.area?.nombre || '—'}</span> <span className="text-xs text-stone-500">({selected.area?.sigla || 's/sigla'})</span></div>
                                <div><span className="text-stone-500 dark:text-wa-muted">Tipo:</span> <span className="font-medium">{selected.tipo_documento?.nombre || '—'}</span> <span className="text-xs text-stone-500">({selected.tipo_documento?.sigla || 's/sigla'})</span></div>
                                <div><span className="text-stone-500 dark:text-wa-muted">Año:</span> <span className="font-mono font-medium">{selected.year}</span></div>
                                <div><span className="text-stone-500 dark:text-wa-muted">Último número usado:</span> <span className="font-mono font-medium">{selected.last_number}</span></div>
                                <div><span className="text-stone-500 dark:text-wa-muted">Próximo correlativo:</span> <span className="font-mono font-medium">{(selected.last_number ?? 0) + 1}</span></div>
                                <div><span className="text-stone-500 dark:text-wa-muted">Vista previa próximo código:</span> <span className="font-mono font-medium">{selectedCode}</span></div>
                            </div>

                            <div>
                                <h3 className="mb-2 text-sm font-semibold">Historial de reinicios / ajustes</h3>
                                <div className="overflow-auto">
                                    <table className="table" aria-busy={loadingAdj}>
                                        <thead>
                                            <tr><th>Fecha</th><th>Anterior</th><th>Nuevo (último)</th><th>Próximo</th><th>Usuario</th><th>Glosa</th></tr>
                                        </thead>
                                        <tbody className={loadingAdj ? 'opacity-60 transition-opacity' : ''}>
                                            {adjustments.map((a) => (
                                                <tr key={a.id}>
                                                    <td className="text-xs">{a.created_at ? new Date(a.created_at).toLocaleString() : '—'}</td>
                                                    <td className="font-mono">{a.previous_last_number}</td>
                                                    <td className="font-mono">{a.new_last_number}</td>
                                                    <td className="font-mono">{(a.new_last_number ?? 0) + 1}</td>
                                                    <td>{a.user?.username || '—'}</td>
                                                    <td className="max-w-[28rem] truncate" title={a.reason}>{a.reason}</td>
                                                </tr>
                                            ))}
                                            {adjustments.length === 0 && (
                                                <tr><td colSpan={6} className="text-sm text-stone-500 dark:text-wa-muted">{loadingAdj ? 'Cargando...' : 'Esta secuencia no tiene reinicios/ajustes registrados.'}</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="rounded-lg border border-dashed border-stone-300 px-4 py-6 text-sm text-stone-500 dark:border-white/10 dark:text-wa-muted">
                            No hay una secuencia seleccionada.
                        </div>
                    )}
                </div>
            </div>

            <Modal isOpen={modalOpen} onClose={requestCloseModal} title={selectedIsExisting ? 'Ajustar / reiniciar correlativo' : 'Nueva secuencia'}>
                <form onSubmit={submit} className="space-y-3">
                    <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-100">
                        Ajuste manual (solo ADMIN). No modifica documentos ya emitidos. Use una glosa clara. Si el correlativo ajustado ya existe, se permitirá repetir el Nro. (los números pueden repetirse).
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Select label="Área" value={form.area_id} onChange={(e) => onFieldChange({ area_id: e.target.value })} options={areaSelectOptions} required />
                        <Select label="Tipo de documento" value={form.document_type_id} onChange={(e) => onFieldChange({ document_type_id: e.target.value })} options={tipoSelectOptions} required />
                        <Input label="Año" type="number" min="2000" max="2100" value={form.year} onChange={(e) => onFieldChange({ year: e.target.value })} onBlur={() => refreshPreview()} required />
                        <Input label="Nuevo próximo correlativo (entero >= 1)" type="number" min="1" value={form.next_number} onChange={(e) => setForm({ ...form, next_number: e.target.value })} required />
                    </div>

                    <div className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-700 dark:bg-white/5 dark:text-wa-muted space-y-1">
                        <div>Estado: <span className="font-medium">{selectedIsExisting ? 'Secuencia existente (se ajustará)' : 'Nueva secuencia (se creará al guardar)'}</span></div>
                        <div>Último número actual: <span className="font-mono font-medium">{preview?.last_number ?? 0}</span> · Próximo actual: <span className="font-mono font-medium">{preview?.next_number ?? ((Number(preview?.last_number ?? 0) || 0) + 1)}</span></div>
                        <div>Vista previa próximo código: <span className="font-mono font-medium">{preview?.code_preview || preview?.preview_next_code || '—'}</span></div>
                        {preview?.collision_exists && <div className="rounded bg-amber-50 px-2 py-1 text-amber-800 dark:bg-amber-900/20 dark:text-amber-100">Aviso: el correlativo {preview.next_number} ya existe como documento. Si continúas, se permitirá repetir el Nro.</div>}
                    </div>

                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Glosa / motivo del ajuste</span>
                        <textarea className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-wa-header" rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
                    </label>

                    <div className="flex justify-end gap-2 pt-1">
                        <Button type="button" variant="secondary" onClick={requestCloseModal} disabled={saving}>Cancelar</Button>
                        <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : (selectedIsExisting ? 'Aplicar ajuste' : 'Crear secuencia')}</Button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={confirmAdjustOpen} onClose={() => !saving && setConfirmAdjustOpen(false)} title="Confirmar ajuste de correlativo">
                <div className="space-y-4">
                    <p className="text-sm text-stone-700 dark:text-wa-text">
                        Esto ajustará el próximo correlativo. No modifica documentos ya emitidos. ¿Continuar?
                    </p>
                    <div className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600 dark:bg-white/5 dark:text-wa-muted">
                        <div><span className="font-medium">Área/Tipo/Año:</span> {areas.find((a) => a.id === form.area_id)?.nombre || '—'} / {tipos.find((t) => t.id === form.document_type_id)?.nombre || '—'} / {form.year || '—'}</div>
                        <div><span className="font-medium">Nuevo próximo correlativo:</span> {form.next_number || '—'}</div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConfirmAdjustOpen(false)} disabled={saving}>Cancelar</Button>
                        <Button type="button" onClick={doAdjust} disabled={saving}>{saving ? 'Guardando...' : 'Sí, ajustar'}</Button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={confirmDiscardOpen} onClose={() => setConfirmDiscardOpen(false)} title="Cambios sin guardar">
                <div className="space-y-4">
                    <p className="text-sm text-stone-700 dark:text-wa-text">Tiene cambios sin guardar. ¿Desea salir sin guardar?</p>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setConfirmDiscardOpen(false)}>Seguir editando</Button>
                        <Button type="button" variant="danger" onClick={() => { setConfirmDiscardOpen(false); setModalOpen(false); setPreview(null); }}>Salir sin guardar</Button>
                    </div>
                </div>
            </Modal>
        </RoleGuard>
    );
}

export default function DocumentSequences() {
    return <DocumentSequencesPanel />;
}
