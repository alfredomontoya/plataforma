<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTipoDocumentoRequest;
use App\Http\Requests\UpdateTipoDocumentoRequest;
use App\Models\TipoDocumento;
use App\Support\ApiResponse;
use App\Support\LikeSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TipoDocumentoController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $limit = min(max((int) $request->query('limit', 20), 1), 100);
        $q = TipoDocumento::query();

        if ($like = LikeSearch::contains($request->query('search'))) {
            $q->where(function ($w) use ($like) {
                $w->where('nombre', 'like', $like)->orWhere('sigla', 'like', $like);
            });
        }

        if ($request->query('estado') !== null && $request->query('estado') !== '') {
            $q->where('estado', filter_var($request->query('estado'), FILTER_VALIDATE_BOOLEAN));
        }

        $q->orderByDesc('es_predeterminado')->orderBy('nombre');

        return ApiResponse::paginated($q->paginate($limit));
    }

    /** Opciones para selects. Por defecto solo activos (flujos nuevos). */
    public function options(Request $request): JsonResponse
    {
        $raw = $request->query('only_active', $request->query('onlyctive', true));
        $onlyActive = filter_var($raw, FILTER_VALIDATE_BOOLEAN);
        $q = TipoDocumento::query()->orderByDesc('es_predeterminado')->orderBy('nombre');
        if ($onlyActive) {
            $q->where('estado', true);
        }

        return ApiResponse::ok($q->get(['id', 'nombre', 'sigla', 'estado', 'es_predeterminado', 'color']));
    }

    public function store(StoreTipoDocumentoRequest $request): JsonResponse
    {
        $row = TipoDocumento::create($request->validated());

        return ApiResponse::created($row);
    }

    public function show(string $id): JsonResponse
    {
        return ApiResponse::ok(TipoDocumento::findOrFail($id));
    }

    public function update(UpdateTipoDocumentoRequest $request, string $id): JsonResponse
    {
        $row = TipoDocumento::findOrFail($id);
        $row->update($request->validated());

        return ApiResponse::ok($row);
    }

    /** Desactiva (baja lógica). Mantiene trazabilidad histórica. */
    public function destroy(string $id): JsonResponse
    {
        $row = TipoDocumento::findOrFail($id);
        $row->update(['estado' => false, 'es_predeterminado' => false]);

        return ApiResponse::ok(['message' => 'Tipo de documento desactivado.']);
    }

    /** Marca un tipo como predeterminado (solo uno). */
    public function setDefault(string $id): JsonResponse
    {
        $row = TipoDocumento::findOrFail($id);
        if (! $row->estado) {
            return ApiResponse::error('No se puede predeterminar un tipo de documento inactivo.', 422);
        }

        DB::transaction(function () use ($row) {
            TipoDocumento::query()->where('es_predeterminado', true)->where('id', '!=', $row->id)->update(['es_predeterminado' => false]);
            $row->update(['es_predeterminado' => true]);
        });

        return ApiResponse::ok($row->fresh());
    }
}
