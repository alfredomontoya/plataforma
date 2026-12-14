<?php

namespace App\Models;

use App\Models\Concerns\HasMongoId;
use Illuminate\Database\Eloquent\Model;

class DocumentSequenceAdjustment extends Model
{
    use HasMongoId;

    protected $fillable = [
        'document_sequence_id',
        'area_id',
        'document_type_id',
        'year',
        'previous_last_number',
        'new_last_number',
        'reason',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'previous_last_number' => 'integer',
            'new_last_number' => 'integer',
        ];
    }

    public function sequence()
    {
        return $this->belongsTo(DocumentSequence::class, 'document_sequence_id');
    }

    public function area()
    {
        return $this->belongsTo(Area::class, 'area_id');
    }

    public function tipoDocumento()
    {
        return $this->belongsTo(TipoDocumento::class, 'document_type_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
