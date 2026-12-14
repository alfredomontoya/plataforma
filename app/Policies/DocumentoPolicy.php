<?php

namespace App\Policies;

use App\Models\Documento;
use App\Models\User;

class DocumentoPolicy
{
    /** Listado/consulta: roles con acceso al módulo (controlado también por ruta). */
    public function viewAny(User $user): bool
    {
        return in_array($user->role, ['ADMIN', 'JEFE', 'OPERATOR_INGRESO', 'OPERATOR_ENTREGA'], true);
    }

    public function view(User $user, Documento $documento): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function update(User $user, Documento $documento): bool
    {
        return $this->viewAny($user);
    }

    /** Baja lógica. */
    public function deactivate(User $user, Documento $documento): bool
    {
        return $this->viewAny($user);
    }
}
