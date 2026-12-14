<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTipoDocumentoRequest extends FormRequest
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
        if ($this->has('color') && $this->input('color') === '') {
            $this->merge(['color' => null]);
        }
    }

    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'nombre' => ['sometimes', 'string', 'max:191'],
            'sigla' => ['sometimes', 'string', 'max:32', 'alpha_num', Rule::unique('tipo_documentos', 'sigla')->ignore($id)],
            'descripcion' => ['nullable', 'string'],
            'estado' => ['sometimes', 'boolean'],
            'color' => ['nullable', 'string', Rule::in(\App\Models\TipoDocumento::COLORS)],
        ];
    }

    public function messages(): array
    {
        return [
            'sigla.alpha_num' => 'La sigla solo debe contener letras y n?meros, sin espacios.',
            'sigla.unique' => 'Ya existe un tipo de documento con esa sigla.',
            'color.in' => 'El color seleccionado no es válido.',
        ];
    }
}
