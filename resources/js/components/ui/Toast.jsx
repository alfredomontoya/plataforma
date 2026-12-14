import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircleIcon, ExclamationTriangleIcon, XMarkIcon } from '@heroicons/react/24/outline';

const ToastContext = createContext(null);
let nextId = 1;

/**
 * Toasts arriba a la derecha con cierre manual.
 * Mensaje string (compat) o {title, description} para confirmaciones.
 */
export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((t) => t.filter((x) => x.id !== id));
    }, []);

    const push = useCallback((type, message, duration = 6000) => {
        const id = nextId++;
        const structured = message && typeof message === 'object';
        setToasts((t) => [...t, {
            id,
            type,
            title: structured ? message.title : null,
            text: structured ? message.description : String(message ?? ''),
        }]);
        setTimeout(() => dismiss(id), duration);
    }, [dismiss]);

    return (
        <ToastContext.Provider value={{
            toastSuccess: (m, d) => push('success', m, d),
            toastError: (m, d) => push('error', m, d),
        }}>
            {children}
            <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-sm flex-col gap-2">
                {toasts.map((t) => {
                    const isError = t.type === 'error';
                    const Icon = isError ? ExclamationTriangleIcon : CheckCircleIcon;

                    return (
                        <div
                            key={t.id}
                            role="status"
                            className={`card pointer-events-auto flex items-start gap-3 border px-4 py-3 shadow-xl ring-1 ring-black/5 dark:ring-white/10 ${
                                isError
                                    ? 'border-red-300 bg-red-50 dark:border-red-700/50 dark:bg-red-900/20'
                                    : 'border-green-300 bg-green-50 dark:border-green-700/50 dark:bg-green-900/20'
                            }`}
                        >
                            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${isError ? 'text-red-600 dark:text-red-300' : 'text-green-600 dark:text-green-300'}`} />
                            <div className="min-w-0 flex-1">
                                {t.title && <div className="text-sm font-semibold">{t.title}</div>}
                                {t.text && (
                                    <div className={`text-sm ${isError ? 'text-red-800 dark:text-red-200' : 'text-green-800 dark:text-green-200'}`}>
                                        {t.text}
                                    </div>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => dismiss(t.id)}
                                aria-label="Cerrar aviso"
                                className="rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-white/10 dark:hover:text-wa-text"
                            >
                                <XMarkIcon className="h-4 w-4" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export const useToast = () => useContext(ToastContext);
