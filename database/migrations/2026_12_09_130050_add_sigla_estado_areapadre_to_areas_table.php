<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('areas', function (Blueprint $table) {
            $table->string('sigla', 32)->nullable()->after('nombre');
            $table->boolean('estado')->default(true)->after('descripcion');
            $table->char('areapadre_id', 24)->nullable()->after('estado');

            $table->foreign('areapadre_id')->references('id')->on('areas')->nullOnDelete();
            $table->index('areapadre_id');
            $table->index('estado');
            $table->unique('sigla');
        });
    }

    public function down(): void
    {
        Schema::table('areas', function (Blueprint $table) {
            $table->dropForeign(['areapadre_id']);
            $table->dropUnique(['sigla']);
            $table->dropIndex(['areapadre_id']);
            $table->dropIndex(['estado']);
            $table->dropColumn(['sigla', 'estado', 'areapadre_id']);
        });
    }
};


