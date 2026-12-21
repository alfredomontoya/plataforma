<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('tipo_documentos')
            ->where('sigla', 'OF')
            ->update(['color' => 'blue']);
    }

    public function down(): void
    {
        DB::table('tipo_documentos')
            ->where('sigla', 'OF')
            ->update(['color' => 'indigo']);
    }
};
