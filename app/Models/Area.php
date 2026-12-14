<?php

namespace App\Models;

use App\Models\Concerns\HasMongoId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class Area extends Model
{
    use HasMongoId;

    protected $fillable = [
        'nombre',
        'sigla',
        'descripcion',
        'estado',
        'areapadre_id',
    ];

    protected function casts(): array
    {
        return [
            'estado' => 'boolean',
        ];
    }

    public function padre()
    {
        return $this->belongsTo(self::class, 'areapadre_id');
    }

    public function hijos()
    {
        return $this->hasMany(self::class, 'areapadre_id');
    }

    public function puestos()
    {
        return $this->hasMany(Puesto::class, 'areaId');
    }

    public function usuarios()
    {
        return $this->belongsToMany(User::class, 'area_user', 'area_id', 'user_id')
            ->withPivot(['id', 'activo', 'fecha_inicio', 'fecha_fin'])
            ->withTimestamps();
    }

    public function asignacionesUsuarios()
    {
        return $this->hasMany(AreaUser::class, 'area_id');
    }

    /**
     * Valida que no se creen ciclos ni referencias inválidas en la jerarquía.
     */
    public function assertJerarquiaValida(?string $nuevoPadreId): void
    {
        if (! $nuevoPadreId) {
            return;
        }

        if ($this->exists && $nuevoPadreId === $this->id) {
            throw ValidationException::withMessages([
                'areapadre_id' => 'Un Área no puede ser su propio padre.',
            ]);
        }

        $padre = self::query()->find($nuevoPadreId);
        if (! $padre) {
            throw ValidationException::withMessages([
                'areapadre_id' => 'El Área padre seleccionada no existe.',
            ]);
        }

        // Si el Área actual (o uno de sus descendientes) ya es ancestro del padre elegido,
        // asignarlo crearía un ciclo.
        if ($this->exists && $this->esAncestroDe($nuevoPadreId)) {
            throw ValidationException::withMessages([
                'areapadre_id' => 'La jerarquía seleccionada genera un ciclo inválido.',
            ]);
        }
    }

    /**
     * Determina si esta Área es ancestro (o la misma, ya validada aparte) del Área dada.
     */
    public function esAncestroDe(string $areaId): bool
    {
        $actual = $areaId;
        $visitados = [];

        while ($actual) {
            if (in_array($actual, $visitados, true)) {
                return true;
            }
            $visitados[] = $actual;

            if ($this->exists && $actual === $this->id) {
                return true;
            }

            $actual = DB::table('areas')->where('id', $actual)->value('areapadre_id');
        }

        return false;
    }
}
