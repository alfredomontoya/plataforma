import { useEffect, useMemo, useState } from 'react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Legend,
    LabelList,
} from 'recharts';
import api, { isCanceled, isUnauthorized, todayLocal } from '../lib/api';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, DatePicker, Select } from '../components/ui/controls';
import { useToast } from '../components/ui/Toast';

const COLORS = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#ea580c', '#4f46e5', '#059669', '#be185d'];

const fmtDate = (d) => {
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return '—';
    const [y, m, day] = d.split('-');
    return `${day}/${m}/${y}`;
};

function Kpi({ title, value, tone = 'stone' }) {
    const tones = {
        stone: 'bg-stone-100 text-stone-800 dark:bg-white/10 dark:text-wa-text',
        green: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
        red: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
        blue: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    };
    return (
        <div className={`rounded-xl px-4 py-3 ${tones[tone] || tones.stone}`}>
            <div className="text-xs font-medium uppercase tracking-wide opacity-80">{title}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
        </div>
    );
}

export default function DocumentosDashboard() {
    const { toastError } = useToast();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [refreshKey, setRefreshKey] = useState(0);

    const [from, setFrom] = useState(todayLocal());
    const [to, setTo] = useState(todayLocal());
    const [areaId, setAreaId] = useState('');
    const [status, setStatus] = useState('activos');
    const [initialized, setInitialized] = useState(false);

    // Primera carga: toma defaults del backend (área activa del usuario / hoy).
    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        api.get('/documentos/dashboard', {
            params: { from: todayLocal(), to: todayLocal(), status: 'activos' },
            signal: controller.signal,
        })
            .then((r) => {
                const d = r.data?.data;
                setData(d);
                if (d?.filters) {
                    setFrom(d.filters.from || todayLocal());
                    setTo(d.filters.to || todayLocal());
                    setAreaId(d.filters.area_id || '');
                    setStatus(d.filters.status || 'activos');
                }
                setInitialized(true);
            })
            .catch((err) => {
                if (isCanceled(err) || isUnauthorized(err)) return;
                toastError('No se pudo cargar el dashboard documental.');
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Recargas por filtros
    useEffect(() => {
        if (!initialized) return;
        if (!from || !to || from > to) return;
        const controller = new AbortController();
        setLoading(true);
        api.get('/documentos/dashboard', {
            params: { from, to, area_id: areaId, status },
            signal: controller.signal,
        })
            .then((r) => setData(r.data?.data ?? null))
            .catch((err) => {
                if (isCanceled(err) || isUnauthorized(err)) return;
                toastError(err.response?.data?.error || 'No se pudo actualizar el dashboard.');
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [from, to, areaId, status, refreshKey, initialized]);

    const byType = data?.by_type ?? [];
    const byOperator = data?.by_operator ?? [];
    const types = data?.types ?? [];
    const areas = data?.areas ?? [];
    const meta = data?.meta ?? {};
    const totals = data?.totals ?? { total: 0, activos: 0, bajas: 0 };

    const areaOptions = useMemo(() => {
        const opts = areas.map((a) => ({ value: a.id, label: `${a.nombre} (${a.sigla || 's/sigla'})${a.estado ? '' : ' [inactiva]'}` }));
        if (meta.can_view_all_areas) {
            return [{ value: 'all', label: 'Todas las áreas' }, ...opts];
        }
        return opts.length ? opts : [{ value: '', label: 'Sin área activa asignada' }];
    }, [areas, meta.can_view_all_areas]);

    const statusOptions = [
        { value: 'activos', label: 'Solo activos' },
        { value: 'bajas', label: 'Solo dados de baja' },
        { value: 'todos', label: 'Activos + bajas' },
    ];

    const operatorChartData = useMemo(() => {
        return byOperator.map((row) => {
            const r = { name: row.operator, username: row.username, total: row.total };
            for (const t of types) {
                r[t.sigla || t.tipo_id] = row[t.sigla || t.tipo_id] || 0;
            }
            return r;
        });
    }, [byOperator, types]);

    const periodLabel = from === to ? fmtDate(from) : `${fmtDate(from)} a ${fmtDate(to)}`;
    const statusLabel = status === 'activos' ? 'activos' : status === 'bajas' ? 'dados de baja' : 'Activos + bajas';

    return (
        <RoleGuard allowed={['OPERATOR_INGRESO', 'OPERATOR_ENTREGA', 'ADMIN', 'JEFE']}>
            <div className="space-y-4">
                <div className="card space-y-4 p-5">
                    <div className="flex flex-wrap items-end gap-3">
                        <div>
                            <h2 className="text-lg font-semibold">Dashboard — Numeración documental</h2>
                            <p className="text-sm text-stone-500 dark:text-wa-muted">Cuantificación de registros documentales por filtros.</p>
                        </div>
                        <div className="ml-auto flex flex-wrap items-end gap-3">
                            <DatePicker label="Fecha inicio" value={from} onChange={(v) => setFrom(v)} max={to || undefined} />
                            <DatePicker label="Fecha fin" value={to} onChange={(v) => setTo(v)} min={from || undefined} />
                            <Select
                                label="Área"
                                value={areaId}
                                onChange={(e) => setAreaId(e.target.value)}
                                options={areaOptions}
                                disabled={!meta.can_view_all_areas}
                            />
                            <Select label="Estado de registros" value={status} onChange={(e) => setStatus(e.target.value)} options={statusOptions} />
                            <Button variant="secondary" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>Actualizar</Button>
                        </div>
                    </div>

                    {!meta.can_view_all_areas && (
                        <p className="text-xs text-stone-500 dark:text-wa-muted">
                            Vista limitada a su área activa. {meta.user_area ? `Área: ${meta.user_area.nombre} (${meta.user_area.sigla || 's/sigla'}).` : 'No tiene un área activa asignada; solicite a un administrador.'}
                        </p>
                    )}
                    {meta.can_view_all_areas && (
                        <p className="text-xs text-stone-500 dark:text-wa-muted">Como administrador puede filtrar por un área o ver todas las áreas.</p>
                    )}
                    {from && to && from > to && (
                        <p className="text-sm text-red-600">La fecha inicio no puede ser mayor que la fecha fin.</p>
                    )}

                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <Kpi title="Total (filtro)" value={totals.total ?? 0} tone="blue" />
                        <Kpi title="Activos (rango/área)" value={totals.activos ?? 0} tone="green" />
                        <Kpi title="Dados de baja (rango/área)" value={totals.bajas ?? 0} tone="red" />
                        <Kpi title="Tipos con registros" value={byType.length} tone="stone" />
                    </div>
                    <p className="text-xs text-stone-500 dark:text-wa-muted">
                        Mostrando registros <strong>{statusLabel}</strong> del <strong>{periodLabel}</strong>. Los totales “Activos/Bajas” muestran el contexto del mismo rango y área (sin el selector de estado) para evitar ambigüedad.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <div className="card p-5">
                        <h3 className="font-semibold">1. Total por tipo de documento</h3>
                        <p className="mb-3 text-xs text-stone-500 dark:text-wa-muted">Cantidad de registros agrupados por tipo (ej. CI, OF).</p>
                        {byType.length ? (
                            <div style={{ width: '100%', height: Math.max(280, byType.length * 52) }}>
                                <ResponsiveContainer>
                                    <BarChart data={byType} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis type="number" allowDecimals={false} />
                                        <YAxis type="category" dataKey="sigla" width={70} tick={{ fontSize: 12 }} />
                                        <Tooltip formatter={(v) => [v, 'Registros']} labelFormatter={(label, payload) => payload?.[0]?.payload?.label || label} />
                                        <Bar dataKey="total" name="Registros" fill="#dc2626" radius={[0, 4, 4, 0]} maxBarSize={36}>
                                            <LabelList dataKey="total" position="right" />
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <p className="py-10 text-center text-sm text-stone-500 dark:text-wa-muted">{loading ? 'Cargando...' : 'Sin datos para los filtros seleccionados.'}</p>
                        )}
                    </div>

                    <div className="card p-5">
                        <h3 className="font-semibold">2. Registros por operador y tipo de documento</h3>
                        <p className="mb-3 text-xs text-stone-500 dark:text-wa-muted">Desglose por usuario que registró/emitió y tipo de documento.</p>
                        {operatorChartData.length ? (
                            <div style={{ width: '100%', height: Math.max(300, operatorChartData.length * 56) }}>
                                <ResponsiveContainer>
                                    <BarChart data={operatorChartData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis type="number" allowDecimals={false} />
                                        <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} />
                                        <Tooltip />
                                        <Legend />
                                        {types.map((t, idx) => (
                                            <Bar key={t.tipo_id} dataKey={t.sigla || t.tipo_id} name={t.sigla || t.nombre} stackId="a" fill={COLORS[idx % COLORS.length]} maxBarSize={34} />
                                        ))}
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <p className="py-10 text-center text-sm text-stone-500 dark:text-wa-muted">{loading ? 'Cargando...' : 'Sin datos para los filtros seleccionados.'}</p>
                        )}
                    </div>
                </div>

                <div className="card p-5">
                    <h3 className="mb-3 font-semibold">Detalle por operador</h3>
                    <div className="overflow-auto">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Operador</th>
                                    <th>Usuario</th>
                                    {types.map((t) => <th key={t.tipo_id} className="text-right">{t.sigla || t.nombre}</th>)}
                                    <th className="text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {byOperator.map((row) => (
                                    <tr key={row.user_id}>
                                        <td>{row.operator}</td>
                                        <td className="font-mono text-xs">{row.username}</td>
                                        {types.map((t) => <td key={t.tipo_id} className="text-right tabular-nums">{row[t.sigla || t.tipo_id] || 0}</td>)}
                                        <td className="text-right font-semibold tabular-nums">{row.total}</td>
                                    </tr>
                                ))}
                                {byOperator.length === 0 && (
                                    <tr><td colSpan={3 + types.length} className="text-sm text-stone-500 dark:text-wa-muted">Sin datos.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </RoleGuard>
    );
}
