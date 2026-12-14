<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AdjustDocumentSequenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        // La ruta ya está protegida por role:ADMIN; doble resguardo.
        return $this->user()->role === 'ADMIN';
    }

    public function rules(): array
    {
        return [
            'area_id' => ['required', 'string', 'exists:areas,id'],
            'document_type_id' => ['required', 'string', 'exists:tipo_documentos,id'],
            'year' => ['required', 'integer', 'min:2000', 'max:2100'],
            'next_number' => ['required', 'integer', 'min:1', 'max:999999'],
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'area_id.required' => 'Debe seleccionar un área.',
            'area_id.exists' => 'El área seleccionada no existe.',
            'document_type_id.required' => 'Debe seleccionar un tipo de documento.',
            'document_type_id.exists' => 'El tipo de documento seleccionado no existe.',
            'year.required' => 'El año es obligatorio.',
            'next_number.required' => 'Debe indicar el próximo número.',
            'next_number.min' => 'El próximo número debe ser al menos 1.',
            'reason.required' => 'La glosa/motivo es obligatoria.',
            'reason.min' => 'La glosa debe tener al menos 5 caracteres.',
        ];
    }
}
