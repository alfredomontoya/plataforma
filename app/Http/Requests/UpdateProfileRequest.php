<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Actualización de los datos personales del propio usuario.
 * Solo permite nombres y apellidos: no rol, correo, estado ni vínculos.
 */
class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'firstName' => ['required', 'string', 'max:100'],
            'lastName' => ['required', 'string', 'max:100'],
            'paternalSurname' => ['nullable', 'string', 'max:100'],
            'maternalSurname' => ['nullable', 'string', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'firstName.required' => 'El nombre es obligatorio.',
            'firstName.max' => 'El nombre no puede superar 100 caracteres.',
            'lastName.required' => 'El apellido es obligatorio.',
            'lastName.max' => 'El apellido no puede superar 100 caracteres.',
        ];
    }
}
