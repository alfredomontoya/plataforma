const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%&*?';
const ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;

/** Quita tildes y caracteres que no sean letras o números. */
const clean = (value) => String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '');

const randomInt = (max) => {
    if (globalThis.crypto?.getRandomValues) {
        const buffer = new Uint32Array(1);
        globalThis.crypto.getRandomValues(buffer);
        return buffer[0] % max;
    }

    return Math.floor(Math.random() * max);
};

/**
 * Sugerencias deterministas basadas en el nombre del usuario.
 * - password
 * - Inicial del nombre + primer apellido + símbolo
 * - Inicial del nombre + primer apellido + año (2 dígitos) + símbolo
 */
export function suggestPasswords(user) {
    const firstName = clean(user?.firstName) || clean(user?.username) || 'Usuario';
    const lastName = clean(user?.lastName);
    const initial = firstName.charAt(0).toUpperCase();
    const year = String(new Date().getFullYear()).slice(-2);
    const suggestions = [{ label: 'Clave básica', value: 'password' }];

    if (lastName) {
        const base = `${initial}${lastName}`;
        suggestions.push(
            { label: 'Inicial + apellido + símbolo', value: `${base}!` },
            { label: 'Inicial + apellido + año + símbolo', value: `${base}${year}!` },
        );
    }

    return suggestions;
}

/** Contraseña aleatoria con mayúscula, minúscula, número y símbolo. */
export function generateStrongPassword(length = 14) {
    const size = Math.max(4, length);
    const chars = [
        UPPERCASE[randomInt(UPPERCASE.length)],
        LOWERCASE[randomInt(LOWERCASE.length)],
        DIGITS[randomInt(DIGITS.length)],
        SYMBOLS[randomInt(SYMBOLS.length)],
    ];

    while (chars.length < size) {
        chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]);
    }

    for (let i = chars.length - 1; i > 0; i -= 1) {
        const j = randomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
}
