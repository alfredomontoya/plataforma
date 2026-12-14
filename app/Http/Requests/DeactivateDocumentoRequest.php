<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DeactivateDocumentoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'motivo_baja' => ['required', 'string', 'min:5', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'motivo_baja.required' => 'El motivo de baja es obligatorio.',
            'motivo_baja.min' => 'El motivo de baja debe tener al menos 5 caracteres.',
        ];
    }
}
