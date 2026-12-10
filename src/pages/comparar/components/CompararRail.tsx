import {
  Droplets,
  GitCompare,
  GraduationCap,
  Home,
  Layers,
  Map as MapIcon,
  Scale,
  ScatterChart,
  Table2,
  TrendingUp,
  Wifi,
} from 'lucide-react';
import type { CensusYear } from '../../../config/env';

export type IntercensalSubTab =
  | 'flechas'
  | 'piramide'
  | 'mapa'
  | 'educacion'
  | 'vivienda'
  | 'servicios'
  | 'hogares'
  | 'trayectorias'
  | 'serie'
  | 'tabla';

export type CompararView = 'territorios' | IntercensalSubTab;

interface CompararRailProps {
  activeView: CompararView;
  allYears: readonly CensusYear[];
  onSelectView: (view: CompararView) => void;
}

export function CompararRail({ activeView, allYears, onSelectView }: CompararRailProps) {
  const yearsLabel = allYears.join('·');
  const canCompareCensuses = allYears.length >= 2;

  const items: ReadonlyArray<{
    id: IntercensalSubTab;
    label: string;
    icon: typeof TrendingUp;
  }> = [
    { id: 'mapa', label: 'Mapas y Evolución', icon: MapIcon },
    { id: 'flechas', label: 'Flechas y Variación', icon: TrendingUp },
    { id: 'piramide', label: `Demografía y Pirámides (${yearsLabel})`, icon: Scale },
    { id: 'educacion', label: `Educación (${yearsLabel})`, icon: GraduationCap },
    { id: 'vivienda', label: `Vivienda y Materiales (${yearsLabel})`, icon: Home },
    { id: 'servicios', label: `Servicios Públicos (${yearsLabel})`, icon: Droplets },
    { id: 'hogares', label: `Hogares y TIC (${yearsLabel})`, icon: Wifi },
    { id: 'trayectorias', label: 'Trayectorias X vs Y', icon: ScatterChart },
    { id: 'serie', label: `Serie ${yearsLabel}`, icon: Layers },
    { id: 'tabla', label: 'Tabla + CAGR', icon: Table2 },
  ];

  return (
    <aside className="ic-rail" role="tablist" aria-label="Vistas de comparación" aria-orientation="vertical">
      <button
        type="button"
        role="tab"
        aria-selected={activeView === 'territorios'}
        aria-label="Territorio vs Territorio"
        className={`ic-rail-btn${activeView === 'territorios' ? ' active' : ''}`}
        onClick={() => onSelectView('territorios')}
      >
        <GitCompare size={16} strokeWidth={2.1} />
        <span className="ic-rail-tip">Territorio vs Territorio</span>
      </button>

      {canCompareCensuses && (
        <>
          <div className="ic-rail-sep" aria-hidden="true" />
          {items.map((it) => {
            const Icon = it.icon;
            const active = activeView === it.id;
            return (
              <button
                key={it.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={it.label}
                className={`ic-rail-btn${active ? ' active' : ''}`}
                onClick={() => onSelectView(it.id)}
              >
                <Icon size={16} strokeWidth={2.1} />
                <span className="ic-rail-tip">{it.label}</span>
              </button>
            );
          })}
        </>
      )}
    </aside>
  );
}
