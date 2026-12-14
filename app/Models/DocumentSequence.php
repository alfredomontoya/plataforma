<?php

namespace App\Models;

use App\Models\Concerns\HasMongoId;
use Illuminate\Database\Eloquent\Model;

class DocumentSequence extends Model
{
    use HasMongoId;

    protected $fillable = [
        'area_id',
        'document_type_id',
        'year',
        'last_number',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'last_number' => 'integer',
        ];
    }

    public function area()
    {
        return $this->belongsTo(Area::class, 'area_id');
    }

    public function tipoDocumento()
    {
        return $this->belongsTo(TipoDocumento::class, 'document_type_id');
    }

    public function aAdjustments()
    {
        return $this->hasMany(DocumentSequenceAdjustment::class, 'document_sequence_id');
    }
}
