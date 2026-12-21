import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardDocumentIcon, EyeIcon, PencilSquareIcon, NoSymbolIcon, PlusIcon } from '@heroicons/react/24/outline';
import api, { isCanceled, isUnauthorized } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, Input, Modal, SearchInput, Select } from '../components/ui/controls';
import { Pagination, PAGE_SIZE_OPTIONS } from '../components/ui/Pagination';
import { useToast } from '../components/ui/Toast';
import { TIPO_COLOR_HEX, TipoBadge } from './TiposDocumento';

const emptyForm = {
    document_type_id: '',
    referencia: '',
    nombre_destino: '',
    area_destino: '',
    observaciones: '',
};

const PGE_SIZE_KEY = 'documentos.pageSize';
const storedPageSize = () => {
    try {
        const v = Number(window.localStorage.getItem(PGE_SIZE_KEY));
        return PAGE_SIZE_OPTIONS.includes(v) ? v : 20;
    } catch {
        return 20;
    }
};

const fmtDateTime = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('es-BO');
};

export default function Documentos() {
    const { user } = useAuth();
    const { toastSuccess, toastError } = useToast();
    const [rows, setRows] = useState([]);
    const [tipos, setTipos] = useState([]);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(storedPageSize());
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [estado, setEstado] = useState('');
    const [tipoFilter, setTipoFilter] = useState('');
    const { input: searchInput, setInput: setSearchInput, query: search, pending: searchPending, clear: clearSearch } = useDebouncedSearch('', { onCommit: () => setPage(1) });
    const [loading, setLoading] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

    const [modal, setModal] = useState(null); // 'new' | 'edit' | 'view' | 'baja'
    const [form, setForm] = useState(emptyForm);
    const [initialForm, setInitialForm] = useState(emptyForm);
    const [selected, setSelected] = useState(null);
    const [bajaMotivo, setBajaMotivo] = useState('');
    const [saving, setSaving] = useState(false);
    const [seqPreview, setSeqPreview] = useState(null);
    const [seqPreviewLoading, setSeqPreviewLoading] = useState(false);
    const previewRequestRef = useRef(0);

    const reload = () => setRefreshKey((k) => k + 1);

    useEffect(() => {
        api.get('/tipo-documentos/options', { params: { only_active: false } }).then((r) => setTipos(r.data?.data ?? [])).catch(() => setTipos([]));
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        api.get('/documentos', {
            params: {
                ...(search ? { search } : {}),
                ...(estado !== '' ? { estado } : {}),
                ...(tipoFilter ? { document_type_id: tipoFilter } : {}),
                page,
                limit,
            },
            signal: controller.signal,
        })
            .then((r) => {
                const payload = r.data ?? {};
                const last = Math.max(1, payload.totalPages ?? 1);
                if ((payload.page ?? page) > last) { setPage(last); return; }
                setRows(payload.data ?? []);
                setTotal(payload.total ?? 0);
                setTotalPages(last);
            })
            .catch((err) => {
                if (isCanceled(err) || isUnauthorized(err)) return;
                setRows([]);
                setTotal(0);
                setTotalPages(1);
                toastError('No se pudo cargar la numeración documental.');
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, estado, tipoFilter, page, limit, refreshKey]);

    const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initialForm), [form, initialForm]);

    const closeModal = (force = false) => {
        if (!force && (modal === 'edit' || modal === 'new') && isDirty) {
            setConfirmDiscardOpen(true);
            return;
        }
        setModal(null);
        setBajaMotivo('');
    };

    const loadSequencePreview = async (documentTypeId) => {
        const requestId = ++previewRequestRef.current;
        if (!documentTypeId) {
            setSeqPreview(null);
            setSeqPreviewLoading(false);
            return;
        }
        setSeqPreviewLoading(true);
        try {
            const r = await api.get('/document-sequences/preview', { params: { document_type_id: documentTypeId } });
            if (requestId !== previewRequestRef.current) return;
            setSeqPreview(r.data?.data ?? null);
        } catch {
            if (requestId !== previewRequestRef.current) return;
            setSeqPreview(null);
        } finally {
            if (requestId === previewRequestRef.current) setSeqPreviewLoading(false);
        }
    };

    const openNew = () => {
        const defaultTipo = tipos.find((t) => t.estado && t.es_predeterminado);
        const f = { ...emptyForm, document_type_id: defaultTipo?.id || '' };
        setForm(f);
        setInitialForm(f);
        setSelected(null);
        setSeqPreview(null);
        setModal('new');
        if (f.document_type_id) loadSequencePreview(f.document_type_id);
    };

    const openView = async (row) => {
        try {
            const r = await api.get(`/documentos/${row.id}`);
            setSelected(r.data?.data ?? row);
            setModal('view');
        } catch {
            toastError('No se pudo cargar el detalle.');
        }
    };

    const openEdit = (row) => {
        const f = {
            document_type_id: row.document_type_id || '',
            referencia: row.referencia || '',
            nombre_destino: row.nombre_destino || '',
            area_destino: row.area_destino || '',
            observaciones: row.observaciones || '',
        };
        setSelected(row);
        setForm(f);
        setInitialForm(f);
        setModal('edit');
    };

    const openBaja = (row) => {
        setSelected(row);
        setBajaMotivo('');
        setModal('baja');
    };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (modal === 'new') {
                const payload = {
                    document_type_id: form.document_type_id,
                    referencia: form.referencia,
                    nombre_destino: form.nombre_destino || null,
                    area_destino: form.area_destino || null,
                    observaciones: form.observaciones || null,
                };
                const r = await api.post('/documentos', payload);
                const created = r.data.data;
                toastSuccess(`Documento creado: ${created.nro || ''}`);
                setInitialForm(form);
                setSelected(created || null);
                setSeqPreview(null);
                setModal('view');
                reload();
            } else if (modal === 'edit' && selected) {
                const payload = {
                    referencia: form.referencia,
                    nombre_destino: form.nombre_destino || null,
                    area_destino: form.area_destino || null,
                    observaciones: form.observaciones || null,
                };
                const r = await api.patch(`/documentos/${selected.id}`, payload);
                const updated = r.data.data || null;
                toastSuccess('Documento actualizado.');
                setInitialForm(form);
                setSelected(updated || { ...selected, ...payload });
                setModal('view');
                reload();
            }
        } catch (err) {
            const details = err.response?.data?.details;
            const msg = details ? Object.values(details).flat().join(' ') : (err.response?.data?.error || 'Error al guardar.');
            toastError(msg);
        } finally {
            setSaving(false);
        }
    };

    const doBaja = async (e) => {
        e.preventDefault();
        if (!selected) return;
        setSaving(true);
        try {
            await api.post(`/documentos/${selected.id}/baja`, { motivo_baja: bajaMotivo });
            toastSuccess('Documento dado de baja. El correlativo no se reutiliza.');
            setModal(null);
            setBajaMotivo('');
            reload();
        } catch (err) {
            const details = err.response?.data?.details;
            const msg = details ? Object.values(details).flat().join(' ') : (err.response?.data?.error || 'No se pudo dar de baja.');
            toastError(msg);
        } finally {
            setSaving(false);
        }
    };

    const copyNro = async (nro, upper = true) => {
        const text = upper ? String(nro || '').toUpperCase() : String(nro || '').toLowerCase();
        try {
            await navigator.clipboard.writeText(text);
            toastSuccess(`Copiado: ${text}`);
        } catch {
            // Fallback
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            toastSuccess(`Copiado: ${text}`);
        }
    };

    const tipoOptions = [{ value: '', label: 'Todos los tipos' }, ...tipos.map((t) => ({ value: t.id, label: `${t.nombre} (${t.sigla})${t.estado ? '' : ' [inactivo]'}` }))];
    const tipoCreateOptions = [{ value: '', label: 'Seleccione tipo de documento' }, ...tipos.filter((t) => t.estado).map((t) => ({ value: t.id, label: `${t.nombre} (${t.sigla})` }))];

    return (
        <RoleGuard allowed={['OPERATOR_INGRESO', 'OPERATOR_ENTREGA', 'ADMIN', 'JEFE']}>
            <div className="card space-y-4 p-5">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[16rem] flex-1">
                        <span className="mb-1 block text-sm font-medium">Buscar (exacto)</span>
                        <SearchInput
                            value={searchInput}
                            onChange={(e) => { setSearchInput(e.target.value); }}
                            onClear={() => { clearSearch(); setPage(1); }}
                            loading={searchPending}
                            placeholder="Nro, referencia, nombre destino o área destino..."
                        />
                    </div>
                    <Select label="Estado" value={estado} onChange={(e) => { setEstado(e.target.value); setPage(1); }} options={[{ value: '', label: 'Todos (activos y bajas)' }, { value: 'true', label: 'Activos' }, { value: 'false', label: 'Dados de baja' }]} />
                    <Select label="Tipo" value={tipoFilter} onChange={(e) => { setTipoFilter(e.target.value); setPage(1); }} options={tipoOptions} />
                    <Button variant="secondary" onClick={openNew}><PlusIcon className="mr-1 h-4 w-4" />Nuevo</Button>
                </div>
                <p className="text-xs text-stone-500 dark:text-wa-muted">
                    La búsqueda es exacta. Se muestran también los registros dados de baja (correlativo quemado). Origen/área y Nro son históricos e inmutables.
                </p>

                <div className="overflow-auto">
                    <table className="table" aria-busy={loading}>
                        <thead>
                            <tr>
                                <th>Nro</th>
                                <th>Tipo</th>
                                <th>Referencia</th>
                                <th>Origen (histórico)</th>
                                <th>Destino</th>
                                <th>Fecha</th>
                                <th>Usuario</th>
                                <th>Estado</th>
                                <th className="text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
                            {rows.map((r) => (
                                <tr key={r.id} className={!r.estado ? 'opacity-75' : ''}>
                                    <td className="font-mono text-xs font-semibold">
                                        <button type="button" className="text-primary-700 underline-offset-2 hover:underline dark:text-primary-400" onClick={() => openView(r)} title="Ver detalle">
                                            {r.nro}
                                        </button>
                                    </td>
                                    <td><TipoBadge tipo={r.tipo_documento} /></td>
                                    <td className="max-w-[16rem] truncate" title={r.referencia || ''}>{r.referencia || '—'}</td>
                                    <td className="max-w-[14rem] truncate" title={r.origen || ''}>{r.origen || r.area.nombre || '—'}</td>
                                    <td className="max-w-[12rem] truncate" title={[r.nombre_destino, r.area_destino].filter(Boolean).join(' / ') || ''}>
                                        {[r.nombre_destino, r.area_destino].filter(Boolean).join(' / ') || '—'}
                                    </td>
                                    <td className="text-xs">{fmtDateTime(r.created_at)}</td>
                                    <td className="text-xs">{r.user?.username || '—'}</td>
                                    <td>
                                        <span className={`badge ${r.estado ? 'badge-success' : 'badge-danger'}`}>{r.estado ? 'Activo' : 'Baja'}</span>
                                        {!r.estado && r.motivo_baja && <div className="mt-1 max-w-[12rem] truncate text-[11px] text-stone-500" title={r.motivo_baja}>Motivo: {r.motivo_baja}</div>}
                                    </td>
                                    <td className="whitespace-nowrap text-right">
                                        <div className="flex justify-end gap-1">
                                            <Button size="sm" variant="secondary" title="Editar" onClick={() => openEdit(r)} disabled={!r.estado}><PencilSquareIcon className="mr-1 h-4 w-4" />Editar</Button>
                                            <Button size="sm" variant="danger" title="Dar de baja" onClick={() => openBaja(r)} disabled={!r.estado}><NoSymbolIcon className="mr-1 h-4 w-4" />Baja</Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {rows.length === 0 && (
                                <tr><td colSpan={9} className="text-sm text-stone-500 dark:text-wa-muted">{loading ? 'Cargando...' : (search ? 'Sin resultados para la búsqueda exacta.' : 'Sin registros.')}</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <Pagination
                    page={page}
                    totalPages={totalPages}
                    total={total}
                    limit={limit}
                    onPageChange={setPage}
                    onLimitChange={(v) => { setLimit(v); setPage(1); try { window.localStorage.setItem(PGE_SIZE_KEY, String(v)); } catch {} }}
                    disabled={loading}
                />
            </div>

            {/* CREAR / EDITAR */}
            <Modal isOpen={modal === 'new' || modal === 'edit'} onClose={closeModal} title={modal === 'edit' ? `Editar documento ${selected?.nro || ''}` : 'Nuevo documento numerado'}>
                <form onSubmit={save} className="space-y-3">
                    {modal === 'new' ? (
                        <>
                            <fieldset className="block">
                                <legend className="mb-2 block text-sm font-medium">Tipo de documento <span className="text-red-500">*</span></legend>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {tipos.filter((t) => t.estado).map((t) => {
                                        const active = form.document_type_id === t.id;
                                        const color = TIPO_COLOR_HEX[t.color] ?? TIPO_COLOR_HEX.__fallback;
                                        return (
                                            <label
                                                key={t.id}
                                                className={`group relative flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 ${
                                                    active
                                                        ? 'ring-2'
                                                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50 dark:border-white/10 dark:bg-wa-header dark:hover:border-white/20 dark:hover:bg-white/5'
                                                }`}
                                                style={active ? { backgroundColor: color.solid, borderColor: color.solid, '--tw-ring-color': color.ring, outlineColor: color.solid } : undefined}
                                            >
                                                <input
                                                    type="radio"
                                                    name="document_type_id"
                                                    value={t.id}
                                                    checked={active}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setForm((prev) => ({ ...prev, document_type_id: v }));
                                                        loadSequencePreview(v);
                                                    }}
                                                    required
                                                    className="sr-only"
                                                />
                                                <span
                                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                                        active ? '' : 'border-stone-300 bg-white dark:border-white/20 dark:bg-transparent'
                                                    }`}
                                                    style={active ? { borderColor: '#fff', backgroundColor: '#fff' } : undefined}
                                                    aria-hidden="true"
                                                >
                                                    <span
                                                        className={`h-2 w-2 rounded-full ${active ? 'opacity-100' : 'opacity-0'}`}
                                                        style={active ? { backgroundColor: color.solid } : undefined}
                                                    />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex items-center gap-2">
                                                        <span className={`truncate text-sm font-semibold ${active ? 'text-white' : 'text-stone-900 dark:text-wa-text'}`}>{t.nombre}</span>
                                                        <span
                                                            className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                                                                active ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-wa-muted'
                                                            }`}
                                                        >
                                                            {t.sigla}
                                                        </span>
                                                    </span>
                                                    {t.descripcion ? <span className={`mt-0.5 block truncate text-xs ${active ? 'text-white/80' : 'text-stone-500 dark:text-wa-muted'}`}>{t.descripcion}</span> : null}
                                                </span>
                                                {active && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-white" aria-hidden="true" />}
                                            </label>
                                        );
                                    })}
                                    {tipos.filter((t) => t.estado).length === 0 && (
                                        <div className="rounded-lg border border-dashed border-stone-300 px-3 py-3 text-sm text-stone-500 dark:border-white/10 dark:text-wa-muted sm:col-span-2">
                                            No hay tipos de documento activos.
                                        </div>
                                    )}
                                </div>
                            </fieldset>
                            <div
                                className="min-h-[116px] rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5"
                                aria-busy={seqPreviewLoading}
                                aria-live="polite"
                            >
                                <div className="text-xs font-medium text-stone-500 dark:text-wa-muted">
                                    Secuencia (vista previa)
                                    <span className="sr-only">{seqPreviewLoading ? 'Cargando…' : ''}</span>
                                </div>
                                <div className={`mt-1 grid grid-cols-1 gap-1 transition-[opacity,filter] duration-200 sm:grid-cols-3 ${seqPreviewLoading ? 'opacity-50 blur-[1px]' : 'opacity-100 blur-0'}`}>
                                    <div><span className="text-stone-500 dark:text-wa-muted">Secuencia actual (último): </span><span className="font-mono font-semibold">{seqPreview?.last_number ?? '—'}</span></div>
                                    <div><span className="text-stone-500 dark:text-wa-muted">Siguiente probable: </span><span className="font-mono font-semibold">{seqPreview?.next_number ?? '—'}</span></div>
                                    <div className="sm:col-span-3"><span className="text-stone-500 dark:text-wa-muted">Nro. probable: </span><span className="font-mono font-semibold">{seqPreview?.code_preview || '—'}</span></div>
                                    <div className="sm:col-span-3 text-xs text-stone-500 dark:text-wa-muted">
                                        Área: {seqPreview?.area?.nombre ? (seqPreview.area.sigla ? `${seqPreview.area.sigla} - ${seqPreview.area.nombre}` : seqPreview.area.nombre) : '—'}
                                    </div>
                                    <div className="sm:col-span-3 min-h-[20px] text-xs">
                                        {seqPreview?.collision_exists ? (
                                            <span className="rounded bg-amber-50 px-2 py-1 text-amber-800 dark:bg-amber-900/20 dark:text-amber-100">Aviso: el correlativo {seqPreview.next_number} ya existe; se permitirá repetir el Nro. si continúas.</span>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                            <p className="text-xs text-stone-500 dark:text-wa-muted">El Nro. se genera automáticamente al guardar (año del servidor, secuencia segura). El origen se toma de su usuario y su área activa actual.</p>
                        </>
                    ) : (
                        <div className="rounded-lg border border-stone-200 p-3 text-sm dark:border-white/10">
                            <div><span className="text-stone-500">Nro. (inmutable): </span><span className="font-mono font-semibold">{selected?.nro || '—'}</span></div>
                            <div><span className="text-stone-500">Tipo (inmutable): </span>{selected?.tipo_documento?.nombre || ''}</div>
                            <div><span className="text-stone-500">Origen/área histórica (inmutable): </span>{selected?.origen || ''}</div>
                        </div>
                    )}
                    <Input label="Referencia (obligatorio)" value={form.referencia} onChange={(e) => setForm({ ...form, referencia: e.target.value })} required maxLength={500} />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Input label="Nombre destino (opcional)" value={form.nombre_destino} onChange={(e) => setForm({ ...form, nombre_destino: e.target.value })} maxLength={191} />
                        <Input label="Área destino (opcional)" value={form.area_destino} onChange={(e) => setForm({ ...form, area_destino: e.target.value })} maxLength={191} />
                    </div>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Observaciones (opcional)</span>
                        <textarea className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-wa-header" rows={3} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} />
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={closeModal}>Cancelar</Button>
                        <Button type="submit" loading={saving}>Guardar</Button>
                    </div>
                </form>
            </Modal>

            {/* VER */}
            <Modal isOpen={modal === 'view'} onClose={() => { setModal(null); setSelected(null); }} title="Detalle del documento" size="lg">
                {selected && (
                    <div className="space-y-4 text-sm">
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 p-3 dark:border-white/10">
                            <div>
                                <div className="text-xs text-stone-500 dark:text-wa-muted">Nro (texto plano)</div>
                                <div className="font-mono text-lg font-semibold">{selected.nro}</div>
                                <div className="font-mono text-xs text-stone-500">{String(selected.nro || '').toLowerCase()}</div>
                            </div>
                            <div className="ml-auto flex flex-wrap gap-2">
                                <Button size="sm" variant="secondary" onClick={() => copyNro(selected.nro, true)}><ClipboardDocumentIcon className="mr-1 h-4 w-4" />Copiar MAYÚSCULAS</Button>
                                <Button size="sm" variant="secondary" onClick={() => copyNro(selected.nro, false)}><ClipboardDocumentIcon className="mr-1 h-4 w-4" />Copiar minúsculas</Button>
                            </div>
                        </div>
                        <p className="text-xs text-stone-500 dark:text-wa-muted">Se copia como texto plano (sin formato) para que al pegarlo herede el formato del documento destino.</p>

                        <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                            <div><dt className="text-stone-500 dark:text-wa-muted">Tipo de documento</dt><dd>{selected.tipo_documento.nombre || '—'} ({selected.tipo_documento.sigla || '—'})</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Estado</dt><dd><span className={`badge ${selected.estado ? 'badge-success' : 'badge-danger'}`}>{selected.estado ? 'Activo' : 'Dado de baja'}</span></dd></div>
                            <div className="sm:col-span-2"><dt className="text-stone-500 dark:text-wa-muted">Referencia</dt><dd className="whitespace-pre-wrap">{selected.referencia || '—'}</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Origen / Área histórica</dt><dd>{selected.origen || '—'}</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Usuario que generó</dt><dd>{selected.user.username || '—'}</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Nombre destino</dt><dd>{selected.nombre_destino || '—'}</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Área destino</dt><dd>{selected.area_destino || '—'}</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Fecha de registro</dt><dd>{fmtDateTime(selected.created_at)}</dd></div>
                            <div><dt className="text-stone-500 dark:text-wa-muted">Correlativo / año</dt><dd className="font-mono">{selected.correlativo} / {selected.year}</dd></div>
                            <div className="sm:col-span-2"><dt className="text-stone-500 dark:text-wa-muted">Observaciones</dt><dd className="whitespace-pre-wrap">{selected.observaciones || '—'}</dd></div>
                            {!selected.estado && (
                                <>
                                    <div><dt className="text-stone-500 dark:text-wa-muted">Fecha de baja</dt><dd>{fmtDateTime(selected.fecha_baja)}</dd></div>
                                    <div><dt className="text-stone-500 dark:text-wa-muted">Dado de baja por</dt><dd>{selected.baja_user.username || '—'}</dd></div>
                                    <div className="sm:col-span-2"><dt className="text-stone-500 dark:text-wa-muted">Motivo de baja</dt><dd className="whitespace-pre-wrap">{selected.motivo_baja || '—'}</dd></div>
                                </>
                            )}
                        </dl>

                        <div className="flex justify-end border-t border-stone-200 pt-3 dark:border-white/10">
                            <Button type="button" variant="secondary" onClick={() => { setModal(null); setSelected(null); }}>Cerrar</Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* BAJA LÓGICA */}
            <Modal isOpen={modal === 'baja'} onClose={closeModal} title="Dar de baja documento" size="md">
                <form onSubmit={doBaja} className="space-y-3">
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700/40 dark:bg-red-900/20 dark:text-red-200">
                        <strong>Atención:</strong> la baja es lógica (no elimina el registro). El correlativo quedará <strong>quemado</strong> y no se reutilizará. El documento permanecerá visible en el historial como dado de baja.
                    </div>
                    <div className="text-sm">Documento: <span className="font-mono font-semibold">{selected?.nro || '—'}</span></div>
                    <label className="block">
                        <span className="mb-1 block text-sm font-medium">Motivo de baja (obligatorio)</span>
                        <textarea className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-wa-header" rows={3} value={bajaMotivo} onChange={(e) => setBajaMotivo(e.target.value)} required minLength={5} maxLength={1000} placeholder="Indique el motivo de la baja..." />
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={closeModal}>Cancelar</Button>
                        <Button type="submit" variant="danger" loading={saving}>Confirmar baja</Button>
                    </div>
                </form>
            </Modal>
        </RoleGuard>
    );
}
