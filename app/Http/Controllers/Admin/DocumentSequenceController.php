<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\AdjustDocumentSequenceRequest;
use App\Models\DocumentSequence;
use App\Models\DocumentSequenceAdjustment;
use App\Services\DocumentSequenceService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DocumentSequenceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $limit = min(max((int) $request->query('limit', 20), 1), 100);
        $q = DocumentSequence::query()->with(['area', 'tipoDocumento']);

        if ($request->query('area_id')) {
            $q->where('area_id', $request->query('area_id'));
        }
        if ($request->query('document_type_id')) {
            $q->where('document_type_id', $request->query('document_type_id'));
        }
        if ($request->query('year')) {
            $q->where('year', (int) $request->query('year'));
        }

        $q->orderByDesc('year')->orderByDesc('updated_at');

        return ApiResponse::paginated($q->paginate($limit));
    }

    /**
     * Vista previa del código para un área+tipo+año (usa last_number actual, sin consumir).
     */
    /**
     * Vista previa del código para un área+tipo+año (usa last_number actual, sin consumir).
     * Si no se envía area_id, se infiere del área activa del usuario autenticado.
     */
    public function preview(Request $request, DocumentSequenceService $service): JsonResponse
    {
        $data = $request->validate([
            'area_id' => ['nullable', 'string', 'exists:areas,id'],
            'document_type_id' => ['required', 'string', 'exists:tipo_documentos,id'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'uppercase' => ['nullable', 'boolean'],
        ]);

        $areaId = $data['area_id'] ?? null;
        if (! $areaId) {
            $active = \App\Models\AreaUser::query()
                ->where('user_id', $request->user()->id)
                ->where('activo', true)
                ->first();
            $areaId = $active?->area_id;
        }

        $year = (int) ($data['year'] ?? now()->format('Y'));
        $sequence = null;
        if ($areaId) {
            $sequence = DocumentSequence::query()
                ->with(['area', 'tipoDocumento'])
                ->where('area_id', $areaId)
                ->where('document_type_id', $data['document_type_id'])
                ->where('year', $year)
                ->first();
        }

        $next = $sequence ? ((int) $sequence->last_number + 1) : 1;
        $area = $sequence?->area ?: ($areaId ? \App\Models\Area::find($areaId) : null);
        $tipo = $sequence?->tipoDocumento ?: \App\Models\TipoDocumento::find($data['document_type_id']);

        $configuredNext = ((int) ($sequence?->last_number ?? 0)) + 1;
        $next = $configuredNext;
        $maxDoc = 0;
        $collision = false;
        if ($areaId) {
            $maxDoc = (int) (\App\Models\Documento::query()
                ->where('area_id', $areaId)
                ->where('document_type_id', $data['document_type_id'])
                ->where('year', $year)
                ->max('correlativo') ?? 0);

            $collision = \App\Models\Documento::query()
                ->where('area_id', $areaId)
                ->where('document_type_id', $data['document_type_id'])
                ->where('year', $year)
                ->where('correlativo', $next)
                ->exists();
        }


        return ApiResponse::ok([
            'area_id' => $areaId,
            'area' => $area ? ['id' => $area->id, 'nombre' => $area->nombre, 'sigla' => $area->sigla] : null,
            'tipo' => $tipo ? ['id' => $tipo->id, 'nombre' => $tipo->nombre, 'sigla' => $tipo->sigla] : null,
            'year' => $year,
            'last_number' => $sequence ? (int) $sequence->last_number : 0,
            'max_existing_correlativo' => $maxDoc,
            'configured_next_number' => $configuredNext,
            'next_number' => $next,
            'collision_exists' => $collision,
            'code_preview' => ($area && $tipo && $area->sigla && $tipo->sigla)
                 ? $service->formatCode($area->sigla, $tipo->sigla, $next, $year, (bool) ($data['uppercase'] ?? true))
                : null,
            'code_preview_lower' => ($area && $tipo && $area->sigla && $tipo->sigla)
                 ? $service->formatCode($area->sigla, $tipo->sigla, $next, $year, false)
                : null,
        ]);
    }

    /** Ajuste/reinicio manual (solo ADMIN). */
    public function adjust(AdjustDocumentSequenceRequest $request, DocumentSequenceService $service): JsonResponse
    {
        $result = $service->adjustNextNumber($request->user(), $request->validated());

        return ApiResponse::ok([
            'message' => 'Secuencia ajustada. El cambio no modifica documentos ya emitidos.',
            'sequence' => $result['sequence'],
            'adjustment' => $result['adjustment'],
        ]);
    }

    public function adjustments(Request $request): JsonResponse
    {
        $limit = min(max((int) $request->query('limit', 20), 1), 100);
        $q = DocumentSequenceAdjustment::query()->with(['area', 'tipoDocumento', 'user']);

        if ($request->query('area_id')) {
            $q->where('area_id', $request->query('area_id'));
        }
        if ($request->query('document_type_id')) {
            $q->where('document_type_id', $request->query('document_type_id'));
        }
        if ($request->query('year')) {
            $q->where('year', (int) $request->query('year'));
        }

        return ApiResponse::paginated($q->orderByDesc('created_at')->paginate($limit));
    }
}
