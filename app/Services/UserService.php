<?php

namespace App\Services;

use App\Models\AreaUser;
use App\Models\Empleado;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Lógica de creación/edición de usuarios.
 * El cargo histórico vive en empleado_puestos; aqu? se gestiona la cuenta
 * y, opcionalmente, su Área activa (numeración documental).
 */
class UserService
{
    /**
     * Crea el usuario y asigna el rol Spatie. Si trae `empleadoId`, los
     * nombres de la cuenta se copian desde el empleado (el empleado manda).
     * Si trae `area_id`, registra el Área activa del usuario.
     */
    public function create(array $data, ?User $creator = null): User
    {
        return DB::transaction(function () use ($data, $creator) {
            $empleado = isset($data['empleadoId'])
                ? Empleado::findOrFail($data['empleadoId'])
                : null;

            $user = User::create([
                'username' => $data['username'],
                'password' => $data['password'],
                'email' => $data['email'] ?? null,
                'role' => $data['role'],
                'firstName' => $empleado?->nombre ?? $data['firstName'],
                'lastName' => $empleado?->apellidos ?? $data['lastName'],
                'paternalSurname' => $empleado ? null : ($data['paternalSurname'] ?? null),
                'maternalSurname' => $empleado ? null : ($data['maternalSurname'] ?? null),
                'isActive' => $data['isActive'] ?? true,
                'canBackfill' => $data['canBackfill'] ?? true,
                'empleadoId' => $empleado?->id,
                'creadoPorUsuarioId' => $creator?->id,
            ]);

            $user->assignRole($user->role);

            $this->syncArea($user, $data['area_id'] ?? null);

            return $user->fresh(['empleado', 'roles', 'areaActiva.area']);
        });
    }

    /** Asigna/cambia/elimina el Área activa (opcional). */
    public function syncArea(User $user, ?string $areaId): void
    {
        $areaId = $areaId !== '' ? $areaId : null;

        if ($areaId) {
            $user->asignarAreaActiva($areaId, now()->toDateString());
            return;
        }

        // Sin Área: cerrar asignación activa si existiera.
        $active = AreaUser::query()->where('user_id', $user->id)->where('activo', true)->first();
        if ($active) {
            $active->update(['activo' => false, 'fecha_fin' => now()->toDateString()]);
        }
    }
}
