import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/auth';
import { RoleGuard } from '../components/layout/RoleGuard';
import { Button, Input, PasswordInput } from '../components/ui/controls';
import { useToast } from '../components/ui/Toast';
import { ALL_ROLES, ROLE_LABELS } from '../lib/roles';
import { generateStrongPassword, suggestPasswords } from '../lib/password';

const EMPTY_NAMES = {
    firstName: '',
    lastName: '',
    paternalSurname: '',
    maternalSurname: '',
};

const EMPTY_PASSWORDS = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
};

export default function Profile() {
    return (
        <RoleGuard allowed={ALL_ROLES}>
            <ProfileContent />
        </RoleGuard>
    );
}

function ProfileContent() {
    const { user, refreshUser } = useAuth();
    const { toastSuccess, toastError } = useToast();
    const [names, setNames] = useState(EMPTY_NAMES);
    const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
    const [savingNames, setSavingNames] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [generated, setGenerated] = useState(() => generateStrongPassword());

    useEffect(() => {
        setNames({
            firstName: user?.firstName ?? '',
            lastName: user?.lastName ?? '',
            paternalSurname: user?.paternalSurname ?? '',
            maternalSurname: user?.maternalSurname ?? '',
        });
    }, [user?.firstName, user?.lastName, user?.paternalSurname, user?.maternalSurname]);

    if (!user) return null;

    const suggestions = suggestPasswords(user);

    const applyPassword = (value) => {
        setPasswords((prev) => ({ ...prev, newPassword: value, confirmPassword: value }));
    };

    const saveNames = async (event) => {
        event.preventDefault();
        setSavingNames(true);
        try {
            await api.patch('/auth/profile', names);
            await refreshUser();
            toastSuccess('Datos personales actualizados.');
        } catch (err) {
            toastError(err.response?.data?.error || 'No se pudieron actualizar los datos.');
        } finally {
            setSavingNames(false);
        }
    };

    const savePassword = async (event) => {
        event.preventDefault();
        setSavingPassword(true);
        try {
            await api.post('/auth/change-password', passwords);
            setPasswords(EMPTY_PASSWORDS);
            toastSuccess('Contraseña actualizada.');
        } catch (err) {
            toastError(err.response?.data?.error || 'No se pudo cambiar la contraseña.');
        } finally {
            setSavingPassword(false);
        }
    };

    return (
        <div className="mx-auto max-w-4xl space-y-4">
            <div className="card p-5">
                <h1 className="text-lg font-semibold">Mi perfil</h1>
                <p className="text-sm text-stone-500 dark:text-wa-muted">
                    Actualiza tus datos personales y la contraseña de acceso.
                </p>

                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                        <dt className="text-stone-500 dark:text-wa-muted">Usuario</dt>
                        <dd className="font-mono">{user.username}</dd>
                    </div>
                    <div>
                        <dt className="text-stone-500 dark:text-wa-muted">Correo</dt>
                        <dd>{user.email || '—'}</dd>
                    </div>
                    <div>
                        <dt className="text-stone-500 dark:text-wa-muted">Rol</dt>
                        <dd><span className="badge badge-primary">{ROLE_LABELS[user.role] ?? user.role}</span></dd>
                    </div>
                </dl>
            </div>

            <div className="card p-5">
                <h2 className="text-base font-semibold">Datos personales</h2>
                <form onSubmit={saveNames} className="mt-3 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Input
                            label="Nombre"
                            value={names.firstName}
                            onChange={(e) => setNames({ ...names, firstName: e.target.value })}
                            required
                        />
                        <Input
                            label="Primer apellido"
                            value={names.lastName}
                            onChange={(e) => setNames({ ...names, lastName: e.target.value })}
                            required
                        />
                        <Input
                            label="Segundo apellido"
                            value={names.paternalSurname}
                            onChange={(e) => setNames({ ...names, paternalSurname: e.target.value })}
                        />
                        <Input
                            label="Tercer apellido"
                            value={names.maternalSurname}
                            onChange={(e) => setNames({ ...names, maternalSurname: e.target.value })}
                        />
                    </div>
                    <Button type="submit" loading={savingNames}>Guardar datos</Button>
                </form>
            </div>

            <div className="card p-5">
                <h2 className="text-base font-semibold">Cambiar contraseña</h2>
                <form onSubmit={savePassword} className="mt-3 space-y-3">
                    <PasswordInput
                        label="Contraseña actual"
                        value={passwords.currentPassword}
                        onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                        required
                        autoComplete="current-password"
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                        <PasswordInput
                            label="Nueva contraseña"
                            value={passwords.newPassword}
                            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                            required
                            autoComplete="new-password"
                        />
                        <PasswordInput
                            label="Confirmar contraseña"
                            value={passwords.confirmPassword}
                            onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                            required
                            autoComplete="new-password"
                        />
                    </div>

                    <div className="space-y-2">
                        <p className="text-sm font-medium">Sugerencias</p>
                        <div className="flex flex-wrap gap-2">
                            {suggestions.map((suggestion) => (
                                <button
                                    key={suggestion.label}
                                    type="button"
                                    onClick={() => applyPassword(suggestion.value)}
                                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-left text-xs transition hover:bg-stone-100 dark:border-white/10 dark:hover:bg-white/5"
                                >
                                    <span className="block text-stone-500 dark:text-wa-muted">{suggestion.label}</span>
                                    <span className="font-mono">{suggestion.value}</span>
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => applyPassword(generated)}
                                className="rounded-lg border border-stone-300 px-3 py-1.5 text-left text-xs transition hover:bg-stone-100 dark:border-white/10 dark:hover:bg-white/5"
                            >
                                <span className="block text-stone-500 dark:text-wa-muted">Segura generada</span>
                                <span className="font-mono">{generated}</span>
                            </button>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setGenerated(generateStrongPassword())}
                        >
                            Generar otra contraseña
                        </Button>
                    </div>

                    <Button type="submit" loading={savingPassword}>Cambiar contraseña</Button>
                </form>
            </div>
        </div>
    );
}
