<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AssignUserAreaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'area_id' => ['required', 'string', 'exists:areas,id'],
            'fecha_inicio' => ['required', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'area_id.required' => 'Debe seleccionar un Área.',
            'area_id.exists' => 'El Área seleccionada no existe.',
            'fecha_inicio.required' => 'La fecha de inicio es obligatoria.',
            'fecha_inicio.date' => 'La fecha de inicio no es válida.',
        ];
    }
}
