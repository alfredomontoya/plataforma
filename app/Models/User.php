<?php

namespace App\Models;

use App\Models\Concerns\HasMongoId;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasMongoId, HasRoles, Notifiable;

    /**
     * (M12) Nota de seguridad: `isActive`, `canBackfillEnabledAt` y
     * `empleadoId` se mantienen asignables en masa porque hay código que
     * NO puede tocarse y depende de ello:
     *   - database/seeders/UsersSeeder.php: firstOrCreate([... 'role','isActive']) y
     *     update(['canBackfill' => true, 'canBackfillEnabledAt' => ...]).
     *   - app/Services/UserService.php: User::create([... 'role','isActive']).
     * Reducir $fillable rompería silenciosamente esos flujos y los tests
     * (UsersServicesTest / AuthTest). Mitigación aplicada sin romper contratos:
     * estas columnas sólo se escriben desde endpoints protegidos por
     * `auth:sanctum` + `role:ADMIN` y validados por FormRequest; nunca provienen
     * de datos de usuario sin filtrar.
     */
    protected $fillable = [
        'username',
        'password',
        'email',
        'role',
        'firstName',
        'lastName',
        'paternalSurname',
        'maternalSurname',
        'isActive',
        'canBackfill',
        'canBackfillEnabledAt',
        'empleadoId',
        'creadoPorUsuarioId',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'isActive' => 'boolean',
            'canBackfill' => 'boolean',
            'canBackfillEnabledAt' => 'date',
        ];
    }

    public function entries()
    {
        return $this->hasMany(Entry::class, 'userId');
    }

    public function tramiteRegistros()
    {
        return $this->hasMany(TramiteRegistro::class, 'userId');
    }

    public function templates()
    {
        return $this->hasMany(Template::class, 'uploadedById');
    }

    public function reports()
    {
        return $this->hasMany(Report::class, 'generatedById');
    }

    /** Empleado de RRHH vinculado (1:1 opcional). */
    public function empleado()
    {
        return $this->belongsTo(Empleado::class, 'empleadoId');
    }

    public function creadoPorUsuario()
    {
        return $this->belongsTo(self::class, 'creadoPorUsuarioId');
    }

    /** Puesto actual del empleado vinculado (FK a puestos normalizados). */
    public function puestoActual()
    {
        return $this->hasOneThrough(
            EmpleadoPuesto::class,
            Empleado::class,
            'id',       // Empleado.id (clave foránea en users.empleadoId)
            'empleadoId', // EmpleadoPuesto.empleadoId
            'empleadoId', // users.empleadoId (clave local)
            'id'          // EmpleadoPuesto.id (clave local)
        )->whereNull('fechaFin');
    }

    public function areas()
    {
        return $this->belongsToMany(Area::class, 'area_user', 'user_id', 'area_id')
            ->withPivot(['id', 'activo', 'fecha_inicio', 'fecha_fin'])
            ->withTimestamps();
    }

    public function areaAsignaciones()
    {
        return $this->hasMany(AreaUser::class, 'user_id');
    }

    public function areaActiva()
    {
        return $this->hasOne(AreaUser::class, 'user_id')->where('activo', true)->latestOfMany('fecha_inicio');
    }

    /** Devuelve la asignación activa (con Área) o null. */
    public function areaActivaActual(): ?AreaUser
    {
        return $this->areaActiva()->with('area')->first();
    }

    /** Historial completo de áreas del usuario (más reciente primero). */
    public function historialAreas()
    {
        return $this->areaAsignaciones()
            ->with('area')
            ->orderByDesc('fecha_inicio')
            ->orderByDesc('created_at')
            ->get();
    }

    /**
     * Asigna una nueva Área activa al usuario garantizando una sola activa a la vez.
     * Desactiva la anterior (con fecha_fin) dentro de una transacción.
     */
    public function asignarAreaActiva(string $areaId, string $fechaInicio): AreaUser
    {
        return \Illuminate\Support\Facades\DB::transaction(function () use ($areaId, $fechaInicio) {
            $area = Area::query()->find($areaId);
            if (! $area) {
                throw \Illuminate\Validation\ValidationException::withMessages(['area_id' => 'El Área seleccionada no existe.']);
            }
            if (! $area->estado) {
                throw \Illuminate\Validation\ValidationException::withMessages(['area_id' => 'No se puede asignar un Área inactiva.']);
            }

            $activa = $this->areaAsignaciones()->where('activo', true)->lockForUpdate()->first();
            if ($activa) {
                if ($activa->area_id === $areaId) {
                    return $activa->load('area');
                }
                $activa->update([
                    'activo' => false,
                    'fecha_fin' => $fechaInicio,
                ]);
            }

            $nueva = $this->areaAsignaciones()->create([
                'area_id' => $areaId,
                'activo' => true,
                'fecha_inicio' => $fechaInicio,
                'fecha_fin' => null,
            ]);

            return $nueva->load('area');
        });
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->firstName} {$this->lastName} {$this->paternalSurname} {$this->maternalSurname}");
    }

    /**
     * Nombre para display: prioriza el empleado de RRHH (con tratamiento
     * académico) y cae a los nombres de la cuenta cuando no hay vínculo.
     */
    public function getDisplayNameAttribute(): string
    {
        $empleado = $this->empleado;

        if ($empleado) {
            $nombre = trim("{$empleado->nombre} {$empleado->apellidos}");
            $nombre = trim("{$empleado->tratamiento->abreviatura} {$nombre}");

            if ($nombre !== '') {
                return $nombre;
            }
        }

        return $this->fullName;
    }
}
