<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documentos', function (Blueprint $table) {
            $table->char('id', 24)->primary();
            $table->string('nro', 80)->unique();
            $table->char('document_type_id', 24);
            $table->char('user_id', 24);
            $table->char('area_id', 24);
            $table->unsignedInteger('correlativo');
            $table->unsignedSmallInteger('year');
            $table->string('referencia', 500);
            $table->string('origen', 191);
            $table->string('nombre_destino', 191)->nullable();
            $table->string('area_destino', 191)->nullable();
            $table->text('observaciones')->nullable();
            $table->boolean('estado')->default(true);
            $table->text('motivo_baja')->nullable();
            $table->timestamp('fecha_baja')->nullable();
            $table->char('baja_user_id', 24)->nullable();
            $table->timestamps();

            $table->foreign('document_type_id')->references('id')->on('tipo_documentos')->restrictOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->restrictOnDelete();
            $table->foreign('area_id')->references('id')->on('areas')->restrictOnDelete();
            $table->foreign('baja_user_id')->references('id')->on('users')->nullOnDelete();

            $table->index(['estado', 'created_at']);
            $table->index(['area_id', 'document_type_id', 'year']);
            $table->index('referencia');
            $table->index('nombre_destino');
            $table->index('area_destino');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documentos');
    }
};
