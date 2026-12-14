<?php

namespace App\Models;

use App\Models\Concerns\HasMongoId;
use Illuminate\Database\Eloquent\Model;

class Documento extends Model
{
    use HasMongoId;

    protected $fillable = [
        'nro',
        'document_type_id',
        'user_id',
        'area_id',
        'correlativo',
        'year',
        'referencia',
        'origen',
        'nombre_destino',
        'area_destino',
        'observaciones',
        'estado',
        'motivo_baja',
        'fecha_baja',
        'baja_user_id',
    ];

    protected function casts(): array
    {
        return [
            'estado' => 'boolean',
            'correlativo' => 'integer',
            'year' => 'integer',
            'fecha_baja' => 'datetime',
        ];
    }

    public function tipoDocumento()
    {
        return $this->belongsTo(TipoDocumento::class, 'document_type_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function area()
    {
        return $this->belongsTo(Area::class, 'area_id');
    }

    public function bajaUser()
    {
        return $this->belongsTo(User::class, 'baja_user_id');
    }
}
