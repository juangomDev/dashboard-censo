import { memo } from 'react';
import { fmtInt, fmtPct } from '../../../services/data/aggregator';
import type { RankItem } from '../logic/buildPdfPayloads';
import type { MetricConfig, MetricKey } from '../logic/metricsConfig';

interface RankingListProps {
  items: readonly RankItem[];
  metric: MetricKey;
  metricCfg: MetricConfig;
  showSexBars: boolean;
  maxRank: number;
}

export const RankingList = memo(function RankingList({
  items,
  metric,
  metricCfg,
  showSexBars,
  maxRank,
}: RankingListProps) {
  return (
    <div className="ranking-scroll-wrap">
      <div className="hbar-list ranking-scroll">
        {items.map((it) => {
          const hasSplit = showSexBars && it.hombres + it.mujeres > 0;
          const sexTot = it.hombres + it.mujeres || 1;
          const totalPct = metric === 'sexo' ? 100 : (it.val / maxRank) * 100;
          const malePct = totalPct * (it.hombres / sexTot);
          const femalePct = totalPct * (it.mujeres / sexTot);
          const tip = hasSplit
            ? `${it.name}: ${fmtInt(it.val)} · Hombres: ${fmtInt(it.hombres)} (${fmtPct(it.hombres / sexTot)}) · Mujeres: ${fmtInt(it.mujeres)} (${fmtPct(it.mujeres / sexTot)})`
            : `${it.name}: ${metricCfg.fmt(it.val)}`;

          return (
            <button
              key={it.id}
              type="button"
              className={`rank-row${it.active ? ' active' : ''}`}
              title={tip}
              onClick={it.onClick}
            >
              <div className="hbar-head u-mb-5">
                <span className="hbar-label">
                  {it.name} <span className="code-tag">{it.sub}</span>
                  {it.noPoly && <span className="code-tag">Sin polígono</span>}
                </span>
                <span className="hbar-nums">
                  <strong>{metricCfg.fmt(it.val)}</strong>
                </span>
              </div>
              {hasSplit ? (
                <div className="bar-track bar-track-split">
                  <div className="bar-fill-male" style={{ width: `${malePct}%` }} />
                  <div className="bar-fill-female" style={{ width: `${femalePct}%` }} />
                </div>
              ) : (
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${totalPct}%` }} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});
