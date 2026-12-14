<?php

namespace App\Services;

use App\Models\Area;
use App\Models\AreaUser;
use App\Models\DocumentSequence;
use App\Models\DocumentSequenceAdjustment;
use App\Models\Documento;
use App\Models\TipoDocumento;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DocumentSequenceService
{
    /**
     * Reserva el siguiente correlativo de forma segura (concurrencia) y devuelve el codigo.
     *
     * @return array{sequence: DocumentSequence, number:int, code:string}
     */
    public function reserveNext(User $user, string $documentTypeId, int $year = null, bool $uppercase = true): array
    {
        $year = $year ?? (int) now()->format('Y');
        $lastException = null;

        for ($attempt = 0; $attempt < 3; $attempt++) {
            try {
                return DB::transaction(function () use ($user, $documentTypeId, $year, $uppercase) {
                    $activeAssignment = AreaUser::query()
                        ->where('user_id', $user->id)
                        ->where('activo', true)
                        ->lockForUpdate()
                        ->first();

                    if (! $activeAssignment) {
                        throw ValidationException::withMessages([
                            'area' => 'El usuario no tiene un área activa asignada. Solicite a un administrador que le asigne un área antes de generar numeración.',
                        ]);
                    }

                    $area = Area::query()
                        ->whereKey($activeAssignment->area_id)
                        ->where('estado', true)
                        ->first();

                    if (! $area) {
                        throw ValidationException::withMessages([
                            'area' => 'Su área activa no está disponible (inactiva o inexistente). Contacte a un administrador.',
                        ]);
                    }

                    if (! is_string($area->sigla) || trim($area->sigla) === '') {
                        throw ValidationException::withMessages([
                            'area' => 'El área activa no tiene sigla configurada. Contacte a un administrador.',
                        ]);
                    }

                    $tipo = TipoDocumento::query()->find($documentTypeId);
                    if (! $tipo) {
                        throw ValidationException::withMessages([
                            'document_type_id' => 'El tipo de documento no existe.',
                        ]);
                    }
                    if (! $tipo->estado) {
                        throw ValidationException::withMessages([
                            'document_type_id' => 'El tipo de documento está inactivo y no puede usarse para nuevos registros.',
                        ]);
                    }

                    $sequence = DocumentSequence::query()
                        ->where('area_id', $area->id)
                        ->where('document_type_id', $tipo->id)
                        ->where('year', $year)
                        ->lockForUpdate()
                        ->first();

                    if (! $sequence) {
                        try {
                            $sequence = new DocumentSequence([
                                'area_id' => $area->id,
                                'document_type_id' => $tipo->id,
                                'year' => $year,
                                'last_number' => 0,
                            ]);
                            $sequence->save();
                        } catch (QueryException $e) {
                            if (! $this->isDuplicateKey($e)) {
                                throw $e;
                            }
                            // Otro proceso la creó; se lee abajo con bloqueo.
                        }
                        $sequence = DocumentSequence::query()
                            ->where('area_id', $area->id)
                            ->where('document_type_id', $tipo->id)
                            ->where('year', $year)
                            ->lockForUpdate()
                            ->firstOrFail();
                    }

                    $next = ((int) $sequence->last_number) + 1;
                    $sequence->update(['last_number' => $next]);

                    $code = $this->formatCode($area->sigla, $tipo->sigla, $next, $year, $uppercase);

                    return [
                        'sequence' => $sequence->fresh(['area', 'tipoDocumento']),
                        'number' => $next,
                        'code' => $code,
                    ];
                });
            } catch (QueryException $e) {
                $lastException = $e;
                if ($this->isDuplicateKey($e) && $attempt < 2) {
                    continue;
                }
                throw $e;
            }
        }

        throw $lastException ?? new \RuntimeException('No se pudo reservar la secuencia.');
    }

    /**
     * Ajuste/reinicio manual de secuencia (solo ADMIN). Audita y advierte si hay colision potencial.
     *
     * @return array{sequence:DocumentSequence,adjustment:DocumentSequenceAdjustment,warning:?string}
     */
    public function adjustNextNumber(User $admin, array $data): array
    {
        return DB::transaction(function () use ($admin, $data) {
            $area = Area::query()->findOrFail($data['area_id']);
            $tipo = TipoDocumento::query()->findOrFail($data['document_type_id']);
            $year = (int) $data['year'];
            $nextNumber = (int) $data['next_number'];
            $newLast = $nextNumber - 1;

            $sequence = DocumentSequence::query()
                ->where('area_id', $area->id)
                ->where('document_type_id', $tipo->id)
                ->where('year', $year)
                ->lockForUpdate()
                ->first();

            $previousLast = $sequence ? (int) $sequence->last_number : 0;

            if (! $sequence) {
                $sequence = new DocumentSequence([
                    'area_id' => $area->id,
                    'document_type_id' => $tipo->id,
                    'year' => $year,
                    'last_number' => $newLast,
                ]);
                $sequence->save();
            } else {
                $sequence->update(['last_number' => $newLast]);
            }

            // Advertencia informativa: se permiten correlativos/Nro repetidos.
            $warning = null;
            $exists = Documento::query()
                ->where('area_id', $area->id)
                ->where('document_type_id', $tipo->id)
                ->where('year', $year)
                ->where('correlativo', $nextNumber)
                ->exists();

            if ($exists) {
                $warning = "Advertencia: ya existe(n) documento(s) con el correlativo {$nextNumber} para esta área/tipo/año. Se permitirá repetir el Nro. si continúa con esta secuencia.";
            }

            $adjustment = new DocumentSequenceAdjustment([
                'area_id' => $area->id,
                'document_type_id' => $tipo->id,
                'year' => $year,
                'previous_last_number' => $previousLast,
                'new_last_number' => $newLast,
                'reason' => $data['reason'],
                'user_id' => $admin->id,
            ]);
            $adjustment->save();

            return [
                'sequence' => $sequence->fresh(['area', 'tipoDocumento']),
                'adjustment' => $adjustment->load(['area', 'tipoDocumento', 'user']),
                'warning' => $warning,
            ];
        });
    }

    public function formatCode(string $areaSigla, string $tipoSigla, int $number, int $year, bool $uppercase = true): string
    {
        $a = preg_replace('/\s+/', '', trim($areaSigla));
        $t = preg_replace('/\s+/', '', trim($tipoSigla));
        if ($uppercase) {
            $a = mb_strtoupper($a);
            $t = mb_strtoupper($t);
        } else {
            $a = mb_strtolower($a);
            $t = mb_strtolower($t);
        }

        return $a . '.' . $t . '.' . str_pad((string) $number, 3, '0', STR_PAD_LEFT) . '/' . $year;
    }

    private function isDuplicateKey(QueryException $e): bool
    {
        // MySQL duplicate entry / SQLSTATE 23000
        $sqlState = $e->errorInfo[0] ?? null;
        $driverCode = $e->errorInfo[1] ?? null;
        return $sqlState === '23000' || $driverCode === 1062;
    }
}
