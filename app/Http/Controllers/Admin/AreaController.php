<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAreaRequest;
use App\Http\Requests\UpdateAreaRequest;
use App\Models\Area;
use App\Support\ApiResponse;
use App\Support\LikeSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AreaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $limit = min(max((int) $request->query('limit', 20), 1), 100);
        $q = Area::query()->with('padre');

        if ($like = LikeSearch::contains($request->query('search'))) {
            $q->where(function ($w) use ($like) {
                $w->where('nombre', 'like', $like)->orWhere('sigla', 'like', $like);
            });
        }

        if ($request->query('estado') !== null && $request->query('estado') !== '') {
            $q->where('estado', filter_var($request->query('estado'), FILTER_VALIDATE_BOOLEAN));
        }

        $q->orderBy('nombre');

        return ApiResponse::paginated($q->paginate($limit));
    }

    /** Lista liviana para selects (incluye inactivas para histórico; el front puede filtrar). */
    public function options(Request $request): JsonResponse
    {
        $onlyActive = filter_var($request->query('only_active', false), FILTER_VALIDATE_BOOLEAN);
        $q = Area::query()->orderBy('nombre');
        if ($onlyActive) {
            $q->where('estado', true);
        }

        return ApiResponse::ok($q->get(['id', 'nombre', 'sigla', 'estado', 'areapadre_id']));
    }

    public function show(string $id): JsonResponse
    {
        return ApiResponse::ok(Area::with('padre')->findOrFail($id));
    }

    public function store(StoreAreaRequest $request): JsonResponse
    {
        $data = $request->validated();
        $area = new Area($data);
        $area->assertJerarquiaValida($data['areapadre_id'] ?? null);
        $area->save();

        return ApiResponse::created($area->load('padre'));
    }

    public function update(UpdateAreaRequest $request, string $id): JsonResponse
    {
        $area = Area::findOrFail($id);
        $data = $request->validated();

        $nuevoPadre = array_key_exists('areapadre_id', $data) ? $data['areapadre_id'] : $area->areapadre_id;
        $area->assertJerarquiaValida($nuevoPadre);

        $area->fill($data);
        $area->save();

        return ApiResponse::ok($area->fresh('padre'));
    }

    /** Baja lógica / reactivación (no borra registros históricos). */
    public function destroy(string $id): JsonResponse
    {
        $area = Area::findOrFail($id);
        $area->update(['estado' => false]);

        return ApiResponse::ok(['message' => 'Área desactivada.']);
    }
}
