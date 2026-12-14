<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreDocumentoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'document_type_id' => ['required', 'string', 'exists:tipo_documentos,id'],
            'referencia' => ['required', 'string', 'max:500'],
            'nombre_destino' => ['nullable', 'string', 'max:191'],
            'area_destino' => ['nullable', 'string', 'max:191'],
            'observaciones' => ['nullable', 'string'],
        ];
    }

    public function messages(): array
    {
        return [
            'document_type_id.required' => 'Debe seleccionar un tipo de documento.',
            'document_type_id.exists' => 'El tipo de documento seleccionado no existe.',
            'referencia.required' => 'La referencia es obligatoria.',
            'referencia.max' => 'La referencia no puede superar 500 caracteres.',
        ];
    }
}
