<?php

namespace App\Http\Controllers;

use App\Http\Requests\DeactivateDocumentoRequest;
use App\Http\Requests\StoreDocumentoRequest;
use App\Http\Requests\UpdateDocumentoRequest;
use App\Models\AreaUser;
use App\Models\Documento;
use App\Services\DocumentSequenceService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DocumentoController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Documento::class);

        $limit = min(max((int) $request->query('limit', 20), 1), 100);
        $q = Documento::query()->with(['tipoDocumento', 'user', 'area', 'bajaUser']);

        // Filtro por Área (si se especifica)
        if ($request->query('area_id')) {
            $q->where('area_id', $request->query('area_id'));
        }
        // Filtro por tipo
        if ($request->query('document_type_id')) {
            $q->where('document_type_id', $request->query('document_type_id'));
        }
        // Filtro por estado (activos/bajas/todos). Acepta 'status' (activos|bajas|todos) o 'estado' (true|false|'').
        $status = $request->query('status');
        $estado = $request->query('estado');
        if ($status === 'activos' || $estado === 'true' || $estado === '1') {
            $q->where('estado', true);
        } elseif ($status === 'bajas' || $estado === 'false' || $estado === '0') {
            $q->where('estado', false);
        } elseif ($status === null && $estado === null) {
            // Sin filtro expl?cito: mostrar todos (activos y bajas) para que bajas no "desaparezcan" del index.
        }
        // Filtro por rango de fechas
        if ($request->query('from')) {
            $q->whereDate('created_at', '>=', $request->query('from'));
        }
        if ($request->query('to')) {
            $q->whereDate('created_at', '<=', $request->query('to'));
        }

        // Búsqueda exacta por nro, referencia, nombre_destino, area_destino
        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $q->where(function ($w) use ($search) {
                $w->where('nro', $search)
                    ->orWhere('referencia', $search)
                    ->orWhere('nombre_destino', $search)
                    ->orWhere('area_destino', $search);
            });
        }

        $q->orderByDesc('created_at')->orderByDesc('id');

        return ApiResponse::paginated($q->paginate($limit));
    }

    public function show(string $id): JsonResponse
    {
        $doc = Documento::with(['tipoDocumento', 'user', 'area', 'bajaUser'])->findOrFail($id);
        $this->authorize('view', $doc);

        return ApiResponse::ok($doc);
    }

    public function store(StoreDocumentoRequest $request, DocumentSequenceService $sequenceService): JsonResponse
    {
        $this->authorize('create', Documento::class);

        $data = $request->validated();
        $user = $request->user();

        // Área activa del usuario (histórica al momento de crear)
        $activeAssignment = AreaUser::query()
            ->where('user_id', $user->id)
            ->where('activo', true)
            ->with('area')
            ->first();

        if (! $activeAssignment || ! $activeAssignment->area) {
            return ApiResponse::error('No tiene un Área activa asignada. Solicite a un administrador.', 422);
        }
        if (! $activeAssignment->area->estado) {
            return ApiResponse::error('Su Área activa está deshabilitada. Contacte a un administrador.', 422);
        }

        $result = DB::transaction(function () use ($data, $user, $activeAssignment, $sequenceService) {
            $reserved = $sequenceService->reserveNext($user, $data['document_type_id']);

            $doc = new Documento();
            $doc->nro = $reserved['code'];
            $doc->document_type_id = $data['document_type_id'];
            $doc->user_id = $user->id;
            $doc->area_id = $activeAssignment->area_id;
            $doc->correlativo = $reserved['number'];
            $doc->year = $reserved['sequence']->year;
            $doc->referencia = $data['referencia'];
            $doc->origen = $activeAssignment->area->nombre;
            $doc->nombre_destino = $data['nombre_destino'] ?? null;
            $doc->area_destino = $data['area_destino'] ?? null;
            $doc->observaciones = $data['observaciones'] ?? null;
            $doc->estado = true;
            $doc->save();

            return $doc;
        });

        return ApiResponse::created($result->load(['tipoDocumento', 'user', 'area']));
    }

    public function update(UpdateDocumentoRequest $request, string $id): JsonResponse
    {
        $doc = Documento::findOrFail($id);
        $this->authorize('update', $doc);

        if (! $doc->estado) {
            return ApiResponse::error('No se puede editar un documento dado de baja.', 422);
        }

        $data = $request->validated();

        // Solo campos editables (nro/tipo/usuario-Área origen son inmutables)
        $doc->referencia = $data['referencia'];
        $doc->nombre_destino = $data['nombre_destino'] ?? null;
        $doc->area_destino = $data['area_destino'] ?? null;
        $doc->observaciones = $data['observaciones'] ?? null;
        $doc->save();

        return ApiResponse::ok($doc->fresh(['tipoDocumento', 'user', 'area', 'bajaUser']));
    }

    /** Baja lógica: estado=false, quema correlativo, motivo obligatorio. */
    public function deactivate(DeactivateDocumentoRequest $request, string $id): JsonResponse
    {
        $doc = Documento::findOrFail($id);
        $this->authorize('deactivate', $doc);

        if (! $doc->estado) {
            return ApiResponse::error('El documento ya se encuentra dado de baja.', 422);
        }

        $data = $request->validated();
        $doc->estado = false;
        $doc->motivo_baja = $data['motivo_baja'];
        $doc->fecha_baja = now();
        $doc->baja_user_id = $request->user()->id;
        $doc->save();

        return ApiResponse::ok($doc->fresh(['tipoDocumento', 'user', 'area', 'bajaUser']));
    }
}
