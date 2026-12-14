<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_sequences', function (Blueprint $table) {
            $table->char('id', 24)->primary();
            $table->char('area_id', 24);
            $table->char('document_type_id', 24);
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('last_number')->default(0);
            $table->timestamps();

            $table->foreign('area_id')->references('id')->on('areas')->restrictOnDelete();
            $table->foreign('document_type_id')->references('id')->on('tipo_documentos')->restrictOnDelete();
            $table->unique(['area_id', 'document_type_id', 'year'], 'doc_seq_area_type_year_unique');
            $table->index(['year']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_sequences');
    }
};
