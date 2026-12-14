<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssignUserAreaRequest;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class UserAreaController extends Controller
{
    /** Historial de áreas del usuario + Área activa actual. */
    public function index(string $id): JsonResponse
    {
        $user = User::findOrFail($id);

        return ApiResponse::ok([
            'user' => $user->only(['id', 'username', 'firstName', 'lastName']),
            'area_activa' => $user->areaActivaActual(),
            'historial' => $user->historialAreas(),
        ]);
    }

    /** Asigna/cambia el Área activa del usuario (desactiva la anterior en transacción). */
    public function store(AssignUserAreaRequest $request, string $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $data = $request->validated();

        $asignacion = $user->asignarAreaActiva($data['area_id'], $data['fecha_inicio']);

        return ApiResponse::created($asignacion);
    }
}
