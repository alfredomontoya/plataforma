<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\AreaUser;
use App\Models\Documento;
use App\Support\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DocumentoDashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Documento::class);

        $user = $request->user();
        $isAdmin = $user->role === 'ADMIN';

        $activeAssignment = AreaUser::query()
            ->where('user_id', $user->id)
            ->where('activo', true)
            ->with('area')
            ->first();

        $userAreaId = $activeAssignment?->area_id;
        $today = now()->toDateString();

        $data = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'area_id' => ['nullable', 'string'],
            'status' => ['nullable', 'in:activos,bajas,todos'],
        ]);

        $from = $data['from'] ?? $today;
        $to = $data['to'] ?? $today;
        $status = $data['status'] ?? 'activos';

        // Filtro de área según rol.
        $requestedArea = $data['area_id'] ?? $userAreaId ?? '';
        if (! $isAdmin) {
            // Operador/usuario no admin: solo su propia área.
            $requestedArea = $userAreaId ?? '';
        }

        $filterAllAreas = $isAdmin && ($requestedArea === 'all' || $requestedArea === '');

        // Opciones de área disponibles para el selector.
        if ($isAdmin) {
            $areas = Area::query()->orderBy('nombre')->get(['id', 'nombre', 'sigla', 'estado']);
        } else {
            $areas = $userAreaId
                ? Area::query()->where('id', $userAreaId)->get(['id', 'nombre', 'sigla', 'estado'])
                : collect();
        }

        $base = Documento::query()
            ->whereDate('documentos.created_at', '>=', $from)
            ->whereDate('documentos.created_at', '<=', $to);

        if ($status === 'activos') {
            $base->where('documentos.estado', true);
        } elseif ($status === 'bajas') {
            $base->where('documentos.estado', false);
        }

        if (! $filterAllAreas) {
            if ($requestedArea) {
                $base->where('documentos.area_id', $requestedArea);
            } else {
                // Sin área activa y no admin / sin selección válida: no mostrar datos.
                $base->whereRaw('1 = 0');
            }
        }

        // Totales (mismo criterio de filtros)
        $total = (clone $base)->count();

        // Totales informativos activos/bajas dentro del mismo rango+área (ignoran selector estado para contexto)
        $contextBase = Documento::query()
            ->whereDate('documentos.created_at', '>=', $from)
            ->whereDate('documentos.created_at', '<=', $to);
        if (! $filterAllAreas) {
            if ($requestedArea) {
                $contextBase->where('documentos.area_id', $requestedArea);
            } else {
                $contextBase->whereRaw('1 = 0');
            }
        }
        $totalActivos = (clone $contextBase)->where('documentos.estado', true)->count();
        $totalBajas = (clone $contextBase)->where('documentos.estado', false)->count();

        // 1) Barras: total por tipo de documento
        $byType = (clone $base)
            ->join('tipo_documentos', 'tipo_documentos.id', '=', 'documentos.document_type_id')
            ->groupBy('documentos.document_type_id', 'tipo_documentos.nombre', 'tipo_documentos.sigla')
            ->orderByDesc(DB::raw('COUNT(*)'))
            ->get([
                'documentos.document_type_id as tipo_id',
                'tipo_documentos.nombre as nombre',
                'tipo_documentos.sigla as sigla',
                DB::raw('COUNT(*) as total'),
            ])
            ->map(fn ($r) => [
                'tipo_id' => $r->tipo_id,
                'nombre' => $r->nombre,
                'sigla' => $r->sigla,
                'label' => $r->sigla ? ($r->sigla.' - '.$r->nombre) : $r->nombre,
                'total' => (int) $r->total,
            ])
            ->values();

        // 2) Por operador y tipo de documento
        $types = $byType->map(fn ($t) => [
            'tipo_id' => $t['tipo_id'],
            'sigla' => $t['sigla'],
            'nombre' => $t['nombre'],
        ])->values();

        $rawByOperatorType = (clone $base)
            ->join('tipo_documentos', 'tipo_documentos.id', '=', 'documentos.document_type_id')
            ->join('users', 'users.id', '=', 'documentos.user_id')
            ->groupBy('documentos.user_id', 'users.username', 'users.firstName', 'users.lastName', 'users.paternalSurname', 'users.maternalSurname', 'documentos.document_type_id', 'tipo_documentos.sigla')
            ->get([
                'documentos.user_id as user_id',
                'users.username',
                'users.firstName',
                'users.lastName',
                'users.paternalSurname',
                'users.maternalSurname',
                'documentos.document_type_id as tipo_id',
                'tipo_documentos.sigla as sigla',
                DB::raw('COUNT(*) as total'),
            ]);

        $operators = [];
        foreach ($rawByOperatorType as $r) {
            $uid = $r->user_id;
            if (! isset($operators[$uid])) {
                $fullName = trim(implode(' ', array_filter([$r->firstName, $r->lastName, $r->paternalSurname, $r->maternalSurname])));
                $operators[$uid] = [
                    'user_id' => $uid,
                    'username' => $r->username,
                    'operator' => $fullName !== '' ? $fullName : $r->username,
                    'total' => 0,
                ];
            }
            $key = $r->sigla ?: $r->tipo_id;
            $operators[$uid][$key] = ((int) ($operators[$uid][$key] ?? 0)) + (int) $r->total;
            $operators[$uid]['total'] += (int) $r->total;
        }

        $byOperator = collect(array_values($operators))
            ->sortByDesc('total')
            ->values();

        return ApiResponse::ok([
            'filters' => [
                'from' => $from,
                'to' => $to,
                'area_id' => $filterAllAreas ? 'all' : $requestedArea,
                'status' => $status,
            ],
            'meta' => [
                'is_admin' => $isAdmin,
                'can_view_all_areas' => $isAdmin,
                'user_area' => $activeAssignment ? [
                    'id' => $activeAssignment->area->id ?? $activeAssignment->area_id,
                    'nombre' => $activeAssignment->area->nombre ?? null,
                    'sigla' => $activeAssignment->area->sigla ?? null,
                ] : null,
                'today' => $today,
            ],
            'areas' => $areas->map(fn ($a) => [
                'id' => $a->id,
                'nombre' => $a->nombre,
                'sigla' => $a->sigla,
                'estado' => (bool) $a->estado,
            ])->values(),
            'totals' => [
                'total' => $total,
                'activos' => $totalActivos,
                'bajas' => $totalBajas,
            ],
            'by_type' => $byType,
            'by_operator' => $byOperator,
            'types' => $types,
        ]);
    }
}
