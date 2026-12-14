<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_sequence_adjustments', function (Blueprint $table) {
            $table->char('id', 24)->primary();
            $table->char('document_sequence_id', 24)->nullable();
            $table->char('area_id', 24);
            $table->char('document_type_id', 24);
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('previous_last_number')->default(0);
            $table->unsignedInteger('new_last_number')->default(0);
            $table->text('reason');
            $table->char('user_id', 24)->nullable();
            $table->timestamps();

            $table->foreign('document_sequence_id')->references('id')->on('document_sequences')->nullOnDelete();
            $table->foreign('area_id')->references('id')->on('areas')->restrictOnDelete();
            $table->foreign('document_type_id')->references('id')->on('tipo_documentos')->restrictOnDelete();
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
            $table->index(['area_id', 'document_type_id', 'year'], 'doc_seq_adj_scope_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_sequence_adjustments');
    }
};
