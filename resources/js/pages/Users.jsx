import { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { ArrowsUpDownIcon, ChevronDownIcon, ChevronUpIcon, EyeIcon, KeyIcon, PencilSquareIcon, PowerIcon } from '@heroicons/react/24/outline';
import api, { isCanceled } from '../lib/api';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, Input, Modal, PasswordInput, SearchInput, Select, SwitchField } from '../components/ui/controls';
import { useToast } from '../components/ui/Toast';
import { ROLE_LABELS, ROLE_OPTIONS } from '../lib/roles';

const COLS = [
    ['username', 'Usuario'],
    ['firstName', 'Nombre Completo'],
    ['role', 'Rol'],
    ['isActive', 'Estado'],
];

const userArea = (u) => u?.areaActiva?.area || u?.area_activa?.area || null;

export default function Users() {
    const { toastSuccess, toastError } = useToast();
    const { userEmailDomain = 'plataforma.com' } = usePage().props;
    const [rows, setRows] = useState([]);
    const [areas, setAreas] = useState([]);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [page, setPage] = useState(1);
    const limit = 20;
    const { input: searchInput, setInput: setSearchInput, query: search, pending: searchPending, clear: clearSearch } = useDebouncedSearch('', {
        onCommit: () => setPage(1),
    });
    const [role, setRole] = useState('');
    const [active, setActive] = useState('');
    const [sortBy, setSortBy] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState('desc');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [viewUser, setViewUser] = useState(null);
    const [loading, setLoading] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);

    const reload = () => setRefreshKey((key) => key + 1);

    const changeRole = (value) => {
        setRole(value);
        setPage(1);
    };

    const changeActive = (value) => {
        setActive(value);
        setPage(1);
    };

    useEffect(() => {
        api.get('/areas/options', { params: { only_active: true } })
            .then((r) => setAreas(r.data?.data ?? []))
            .catch(() => setAreas([]));
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);

        api.get('/users', {
            params: {
                ...(search ? { search } : {}),
                ...(role ? { role } : {}),
                ...(active !== '' ? { isActive: active } : {}),
                page,
                limit,
                sortBy,
                sortOrder,
            },
            signal: controller.signal,
        })
            .then((r) => {
                const payload = r.data ?? {};
                const lastPage = Math.max(1, payload.totalPages ?? 1);

                if ((payload.page ?? page) > lastPage) {
                    setPage(lastPage);
                    return;
                }

                setRows(payload.data ?? []);
                setTotal(payload.total ?? 0);
                setTotalPages(lastPage);
            })
            .catch((err) => {
                if (isCanceled(err)) return;
                setRows([]);
                setTotal(0);
                setTotalPages(1);
                toastError('No se pudo cargar usuarios.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, role, active, page, sortBy, sortOrder, refreshKey]);

    const toggleSort = (col) => {
        if (sortBy === col) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        else {
            setSortBy(col);
            setSortOrder('asc');
        }
        setPage(1);
    };

    const openNew = () => {
        setForm({
            username: '',
            email: '',
            password: 'password',
            role: '',
            isActive: true,
            canBackfill: true,
            area_id: '',
        });
        setModal('new');
    };

    // El correo se autocompleta mientras no se haya editado manualmente.
    const changeUsername = (value) => {
        setForm((prev) => {
            const previousAuto = `${prev.username || ''}@${userEmailDomain}`;
            const isAuto = !prev.email || prev.email === previousAuto;

            return {
                ...prev,
                username: value,
                email: isAuto ? `${value}@${userEmailDomain}` : prev.email,
            };
        });
    };

        const save = async (e) => {
        e.preventDefault();
        // Solo se envían campos actualizables; el usuario y el vínculo al
        // empleado no se tocan desde este formulario.
        const data = {
            email: form.email || null,
            role: form.role || null,
            firstName: form.firstName || '',
            lastName: form.lastName || '',
            paternalSurname: form.paternalSurname || null,
            maternalSurname: form.maternalSurname || null,
            isActive: !!form.isActive,
            canBackfill: !!form.canBackfill,
            area_id: form.area_id || null,
        };

        try {
            if (modal === 'new') {
                const r = await api.post('/users', {
                    ...data,
                    username: form.username,
                    password: form.password,
                });
                const created = r.data?.data ?? null;
                setModal(null);
                toastSuccess('Usuario creado.');
                reload();
                if (created) {
                    setViewUser(created);
                    setModal('view');
                }
            } else {
                await api.patch(`/users/${form.id}`, data);
                setModal(null);
                toastSuccess('Guardado.');
                reload();
            }
        } catch (err) {
            toastError(err.response?.data?.error || 'Error al guardar.');
        }
    };

    const deactivate = async () => {
        try {
            await api.delete(`/users/${form.id}`);
            setModal(null);
            toastSuccess('Usuario desactivado.');
            reload();
        } catch {
            toastError('Error al desactivar.');
        }
    };

    const resetPass = async (id) => {
        try {
            const r = await api.post(`/users/${id}/reset-password`);
            toastSuccess(`Contraseña reseteada a: ${r.data.data.temporaryPassword}`);
        } catch {
            toastError('Error al resetear.');
        }
    };

    const openView = async (id) => {
        try {
            const r = await api.get(`/users/${id}`);
            setViewUser(r.data.data);
            setModal('view');
        } catch {
            toastError('No se pudo cargar el usuario.');
        }
    };

    const th = (key, label) => (
        <th className="cursor-pointer" onClick={() => toggleSort(key)}>
            <span className="inline-flex items-center gap-1">
                {label}
                {sortBy !== key && <ArrowsUpDownIcon className="h-3 w-3 text-stone-400" />}
                {sortBy === key &&
                    (sortOrder === 'asc' ? <ChevronUpIcon className="h-3 w-3 text-primary-700" /> : <ChevronDownIcon className="h-3 w-3 text-primary-700" />)}
            </span>
        </th>
    );

    return (
        <RoleGuard allowed={['ADMIN']}>
            <div className="card space-y-4 p-5">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[16rem] flex-1">
                        <span className="mb-1 block text-sm font-medium">Buscar</span>
                        <SearchInput
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            onClear={clearSearch}
                            loading={searchPending}
                            placeholder="Usuario, nombre o apellido…"
                        />
                    </div>
                    <Select label="Rol" value={role} onChange={(e) => changeRole(e.target.value)} options={[{ value: '', label: 'Todos' }, ...ROLE_OPTIONS]} />
                    <Select label="Estado" value={active} onChange={(e) => changeActive(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Activos' }, { value: 'false', label: 'Inactivos' }]} />
                    <Button variant="secondary" onClick={openNew}>Nuevo</Button>
                </div>
                <div className="overflow-auto">
                    <table className="table" aria-busy={loading}>
                        <thead>
                            <tr>
                                {COLS.map(([k, l]) => th(k, l))}
                                <th>Área</th>
                                <th className="text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
                            {rows.map((u) => (
                                <tr key={u.id}>
                                    <td className="font-mono">{u.username}</td>
                                    <td>{`${u.firstName} ${u.lastName}`}</td>
                                    <td><span className="badge badge-primary">{ROLE_LABELS[u.role] ?? u.role}</span></td>
                                    <td>
                                        <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>{u.isActive ? 'Activo' : 'Inactivo'}</span>
                                        {u.canBackfill && <span className="badge badge-warning ml-1">Retroactivo</span>}
                                    </td>
                                    <td className="text-sm">
                                        {userArea(u)
                                            ? `${userArea(u).sigla ? `${userArea(u).sigla} - ` : ''}${userArea(u).nombre}`
                                            : <span className="text-stone-400 dark:text-wa-muted">—</span>}
                                    </td>
                                    <td className="whitespace-nowrap text-right">
                                        <div className="flex justify-end gap-1">
                                            <Button size="sm" variant="secondary" title="Ver registro" onClick={() => openView(u.id)}><EyeIcon className="mr-1 h-4 w-4" />Ver</Button>
                                            <Button size="sm" variant="secondary" title="Editar usuario" onClick={() => { setForm({ ...u, area_id: userArea(u)?.id || '' }); setModal('edit'); }}><PencilSquareIcon className="mr-1 h-4 w-4" />Editar</Button>
                                            <Button size="sm" variant="secondary" title="Resetear contraseña" onClick={() => resetPass(u.id)}><KeyIcon className="mr-1 h-4 w-4" />Reset</Button>
                                            <Button size="sm" variant="danger" title="Desactivar usuario" onClick={() => { setForm(u); setModal('deactivate'); }}><PowerIcon className="mr-1 h-4 w-4" />Off</Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {rows.length === 0 && (
                                <tr>
                                    <td colSpan={COLS.length + 1} className="text-sm text-stone-500 dark:text-wa-muted">
                                        {loading ? 'Cargando…' : (search || role || active) ? 'Sin resultados.' : 'Sin usuarios registrados.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</Button>
                    <span className="text-sm">{page} / {totalPages}</span>
                    <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>›</Button>
                    <span className="ml-auto text-sm text-stone-500 dark:text-wa-muted">
                        Mostrando {rows.length} de {total} usuarios · {limit} por página
                    </span>
                </div>
            </div>

            <Modal isOpen={modal === 'new' || modal === 'edit'} onClose={() => setModal(null)} title={modal === 'new' ? 'Nuevo usuario' : 'Editar usuario'}>
                <form onSubmit={save} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {modal === 'new' ? (
                            <Input
                                label="Usuario"
                                value={form.username || ''}
                                onChange={(e) => changeUsername(e.target.value)}
                                required
                                autoComplete="off"
                            />
                        ) : (
                            <Input
                                label="Usuario"
                                value={form.username || ''}
                                disabled
                                helperText="El nombre de usuario no se puede modificar."
                            />
                        )}
                        <Input
                            label="Correo"
                            type="email"
                            value={form.email || ''}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            required={modal === 'new'}
                            helperText={
                                modal === 'new'
                                    ? `Se completa automáticamente como usuario@${userEmailDomain}`
                                    : `Editable (por ejemplo, usuario@${userEmailDomain})`
                            }
                        />
                        {modal === 'new' && (
                            <PasswordInput
                                label="Contraseña"
                                value={form.password || ''}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                required
                                helperText="Sugerida: password"
                            />
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Select
                            label="Rol"
                            value={form.role || ''}
                            onChange={(e) => setForm({ ...form, role: e.target.value })}
                            options={ROLE_OPTIONS}
                            placeholder="Seleccione un rol"
                            required
                        />
                        <Select
                            label="Área (opcional)"
                            value={form.area_id || ''}
                            onChange={(e) => setForm({ ...form, area_id: e.target.value })}
                            options={areas.map((a) => ({ value: a.id, label: a.sigla ? `${a.sigla} - ${a.nombre}` : a.nombre }))}
                            placeholder="Sin área asignada"
                            helperText="Define el área activa del usuario para numeración de documentos. Puede dejarse vacío."
                        />
                        <Input label="Nombre" value={form.firstName || ''} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
                        <Input label="Primer apellido" value={form.lastName || ''} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
                        <Input label="Segundo apellido" value={form.paternalSurname || ''} onChange={(e) => setForm({ ...form, paternalSurname: e.target.value })} />
                        <Input label="Tercer apellido" value={form.maternalSurname || ''} onChange={(e) => setForm({ ...form, maternalSurname: e.target.value })} />
                    </div>
                    <div className="space-y-3 rounded-lg border border-stone-200 p-3 dark:border-white/10">
                        <SwitchField
                            label="Usuario activo"
                            description="Permite o bloquea el acceso del usuario al sistema."
                            checked={!!form.isActive}
                            onChange={(checked) => setForm({ ...form, isActive: checked })}
                        />
                        <SwitchField
                            label="Registrar fechas anteriores"
                            description="Habilitado por defecto. Desactívelo para bloquear el registro de fechas anteriores."
                            checked={!!form.canBackfill}
                            onChange={(checked) => setForm({ ...form, canBackfill: checked })}
                        />
                    </div>
                    <Button type="submit">Guardar</Button>
                </form>
            </Modal>

            <Modal isOpen={modal === 'view'} onClose={() => setModal(null)} title="Detalle del usuario">
                {viewUser && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Usuario</dt>
                            <dd className="font-mono">{viewUser.username}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Correo</dt>
                            <dd>{viewUser.email || '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Estado</dt>
                            <dd>
                                <span className={`badge ${viewUser.isActive ? 'badge-success' : 'badge-danger'}`}>{viewUser.isActive ? 'Activo' : 'Inactivo'}</span>
                                {viewUser.canBackfill && <span className="badge badge-warning ml-1">Retroactivo</span>}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Nombre</dt>
                            <dd>{viewUser.firstName || '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Apellido</dt>
                            <dd>{viewUser.lastName || '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Rol</dt>
                            <dd><span className="badge badge-primary">{ROLE_LABELS[viewUser.role] ?? viewUser.role}</span></dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Cargo Actual</dt>
                            <dd>{viewUser.empleado?.puestoActual?.puesto?.nombre || '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Departamento</dt>
                            <dd>{viewUser.empleado?.puestoActual?.puesto?.area?.nombre || '—'}</dd>
                        </div>

                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Área asignada</dt>
                            <dd>{userArea(viewUser) ? `${userArea(viewUser).sigla ? userArea(viewUser).sigla + ' - ' : ''}${userArea(viewUser).nombre}` : '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Registro Retroactivo</dt>
                            <dd>{viewUser.canBackfill ? 'Habilitado' : 'No habilitado'}</dd>
                        </div>
                        <div>
                            <dt className="text-stone-500 dark:text-wa-muted">Creado</dt>
                            <dd>{viewUser.created_at ? new Date(viewUser.created_at).toLocaleString() : '—'}</dd>
                        </div>
                    </dl>
                )}
            </Modal>

            <Modal isOpen={modal === 'deactivate'} onClose={() => setModal(null)} title="Desactivar usuario" size="sm">
                <p className="mb-4 text-sm">¿Desactivar a {form.username}? (no se borra)</p>
                <Button variant="danger" onClick={deactivate}>Desactivar</Button>
            </Modal>
        </RoleGuard>
    );
}
