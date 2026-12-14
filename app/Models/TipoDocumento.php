<?php

namespace App\Models;

use App\Models\Concerns\HasMongoId;
use Illuminate\Database\Eloquent\Model;

class TipoDocumento extends Model
{
    use HasMongoId;

    public const COLORS = ['slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'violet', 'pink'];

    protected $table = 'tipo_documentos';

    protected $fillable = [
        'nombre',
        'sigla',
        'descripcion',
        'estado',
        'es_predeterminado',
        'color',
    ];

    protected function casts(): array
    {
        return [
            'estado' => 'boolean',
            'es_predeterminado' => 'boolean',
        ];
    }

    public function sequences()
    {
        return $this->hasMany(DocumentSequence::class, 'document_type_id');
    }
}
