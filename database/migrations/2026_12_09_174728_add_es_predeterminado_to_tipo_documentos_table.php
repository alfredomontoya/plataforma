<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tipo_documentos', function (Blueprint $table) {
            $table->boolean('es_predeterminado')->default(false)->after('estado');
            $table->index('es_predeterminado');
        });
    }

    public function down(): void
    {
        Schema::table('tipo_documentos', function (Blueprint $table) {
            $table->dropIndex(['es_predeterminado']);
            $table->dropColumn('es_predeterminado');
        });
    }
};
