<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAreaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('sigla')) {
            $sigla = preg_replace('/\s+/', '', (string) $this->input('sigla'));
            $this->merge(['sigla' => strtoupper($sigla ?? '')]);
        }
    }

    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'nombre' => ['sometimes', 'string', 'max:191', Rule::unique('areas', 'nombre')->ignore($id)],
            'sigla' => ['sometimes', 'string', 'max:32', 'alpha_num', Rule::unique('areas', 'sigla')->ignore($id)],
            'descripcion' => ['nullable', 'string'],
            'estado' => ['sometimes', 'boolean'],
            'areapadre_id' => ['nullable', 'string', 'exists:areas,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'nombre.unique' => 'Ya existe un Área con ese nombre.',
            'sigla.alpha_num' => 'La sigla solo debe contener letras y n?meros, sin espacios.',
            'sigla.unique' => 'Ya existe un Área con esa sigla.',
            'areapadre_id.exists' => 'El Área padre seleccionada no existe.',
        ];
    }
}
