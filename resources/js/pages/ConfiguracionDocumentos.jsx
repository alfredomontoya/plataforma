import { useState } from 'react';
import { RoleGuard } from '../components/layout/RoleGuard';
import { TiposDocumentoPanel } from './TiposDocumento';
import { DocumentSequencesPanel } from './DocumentSequences';

const TABS = [
    { key: 'tipos', label: 'Tipos de documento' },
    { key: 'secuencias', label: 'Secuencias' },
];

export default function ConfiguracionDocumentos() {
    const [tab, setTab] = useState('tipos');

    return (
        <RoleGuard allowed={['ADMIN']}>
            <div className="space-y-4">
                <div className="card p-2">
                    <div className="flex flex-wrap gap-2">
                        {TABS.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key)}
                                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                                    tab === t.key
                                        ? 'bg-primary-600 text-white'
                                        : 'text-stone-600 hover:bg-stone-100 dark:text-wa-muted dark:hover:bg-white/10'
                                }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {tab === 'tipos' ? <TiposDocumentoPanel embedded /> : <DocumentSequencesPanel embedded />}
            </div>
        </RoleGuard>
    );
}
