export const ROLE_OPTIONS = [
    { value: 'ADMIN', label: 'Administrador' },
    { value: 'OPERATOR_INGRESO', label: 'Operador de Ingreso' },
    { value: 'OPERATOR_ENTREGA', label: 'Operador de Entrega' },
    { value: 'JEFE', label: 'Jefe' },
];

export const ROLE_LABELS = Object.fromEntries(
    ROLE_OPTIONS.map(({ value, label }) => [value, label])
);

export const ALL_ROLES = ROLE_OPTIONS.map(({ value }) => value);
