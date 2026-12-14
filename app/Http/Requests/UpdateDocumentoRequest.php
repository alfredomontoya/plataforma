<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDocumentoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'referencia' => ['required', 'string', 'max:500'],
            'nombre_destino' => ['nullable', 'string', 'max:191'],
            'area_destino' => ['nullable', 'string', 'max:191'],
            'observaciones' => ['nullable', 'string'],
        ];
    }

    public function messages(): array
    {
        return [
            'referencia.required' => 'La referencia es obligatoria.',
            'referencia.max' => 'La referencia no puede superar 500 caracteres.',
        ];
    }
}
