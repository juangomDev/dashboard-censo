import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { fmtDec, fmtInt, fmtPct, safeDiv } from '../../../services/data/aggregator';
import type { ProfileIndicator, TerritoryProfile } from '../logic/buildTerritoryProfile';
import { FICHA_CTA, type FichaTab } from '../logic/metricsConfig';

interface TerritoryFichaProps {
  profile: TerritoryProfile;
  queryString: string;
}

const FICHA_TABS: ReadonlyArray<[FichaTab, string]> = [
  ['resumen', 'Resumen'],
  ['demografia', 'Demog.'],
  ['vivienda', 'Vivienda'],
  ['hogares', 'Hogares y TIC'],
];

function IndicatorBar({ ind, refShort, refName }: { ind: ProfileIndicator; refShort: string; refName: string }) {
  return (
    <div className="hbar-item">
      <div className="hbar-head">
        <span className="hbar-label">{ind.label}</span>
        <span className="hbar-nums">
          <strong>{fmtPct(ind.val)}</strong>
          {ind.ref !== null && <span className="u-muted-70"> ({refShort}: {fmtPct(ind.ref)})</span>}
        </span>
      </div>
      <div className="bar-track bar-track-sm">
        <div className="bar-fill" style={{ width: `${Math.min(100, ind.val * 100)}%` }} />
        {ind.ref !== null && (
          <div
            className="bar-ref-line"
            style={{ left: `${Math.min(100, ind.ref * 100)}%` }}
            title={`Promedio ${refName}: ${fmtPct(ind.ref)}`}
          />
        )}
      </div>
    </div>
  );
}

export const TerritoryFicha = memo(function TerritoryFicha({ profile, queryString }: TerritoryFichaProps) {
  const [fichaTab, setFichaTab] = useState<FichaTab>('resumen');
  const pctH = safeDiv(profile.dem.hombres, profile.dem.total);
  const pctM = safeDiv(profile.dem.mujeres, profile.dem.total);

  return (
    <div className="parish-ficha">
      <div className="stat-ledger no-top cols-3">
        <div className="ledger-item">
          <span className="ledger-lbl">{profile.stat1Label}</span>
          <span className="ledger-val">
            {profile.stat1Val}
            {profile.stat1Sub && <span className="parish-of"> {profile.stat1Sub}</span>}
          </span>
        </div>
        <div className="ledger-item">
          <span className="ledger-lbl">{profile.stat2Label}</span>
          <span className="ledger-val">{profile.stat2Val}</span>
        </div>
        <div className="ledger-item">
          <span className="ledger-lbl">Edad Mediana</span>
          <span className="ledger-val">{fmtDec(profile.dem.edadMediana, 1)} a.</span>
        </div>
      </div>

      <div className="parish-sex-block">
        <div className="hbar-head u-mb-5">
          <span className="parish-sex-lbl">
            <span className="swatch swatch-male" /> Hombres {fmtPct(pctH)}
          </span>
          <span className="parish-sex-lbl">
            Mujeres {fmtPct(pctM)} <span className="swatch swatch-female" />
          </span>
        </div>
        <div className="bar-track bar-track-split">
          <div className="bar-fill-male" style={{ width: `${pctH * 100}%` }} />
          <div className="bar-fill-female" style={{ width: `${pctM * 100}%` }} />
        </div>
      </div>

      <div className="ficha-tabs" role="tablist" aria-label="Secciones de la ficha territorial">
        {FICHA_TABS.map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={fichaTab === k}
            className={`ficha-tab-btn${fichaTab === k ? ' active' : ''}`}
            onClick={() => setFichaTab(k)}
          >
            {lbl}
          </button>
        ))}
      </div>

      {fichaTab === 'resumen' && (
        <div className="ficha-tab-body">
          <div className="ficha-flat-strip cols-3">
            <div className="ficha-flat-item">
              <span>Viv. Ocupadas</span>
              <strong>{fmtPct(profile.occ[0].pct)}</strong>
            </div>
            <div className="ficha-flat-item">
              <span>Predomina</span>
              <strong>
                {profile.tiposViv[0]?.label} ({fmtPct(profile.tiposViv[0]?.pct || 0, 0)})
              </strong>
            </div>
            <div className="ficha-flat-item">
              <span>Prom. Servicios</span>
              <strong>{fmtPct(profile.srvPromedio)}</strong>
            </div>
          </div>
          <div className="parish-ind-list">
            <div className="parish-ind-title">
              {profile.hasRef ? `Indicadores clave vs ${profile.refName}` : 'Indicadores clave nacionales'}
            </div>
            {profile.indicators.map((ind) => (
              <IndicatorBar key={ind.label} ind={ind} refShort={profile.refShort} refName={profile.refName} />
            ))}
          </div>
        </div>
      )}

      {fichaTab === 'demografia' && (
        <div className="ficha-tab-body">
          <div className="ficha-flat-strip cols-4">
            <div className="ficha-flat-item">
              <span>Masculinidad</span>
              <strong>
                {fmtDec(profile.dem.indiceMasculinidad, 1)} <small>H/100M</small>
              </strong>
            </div>
            <div className="ficha-flat-item">
              <span>Envejecimiento</span>
              <strong>{fmtDec(profile.dem.indiceEnvejecimiento, 1)}</strong>
            </div>
            <div className="ficha-flat-item">
              <span>Dependencia</span>
              <strong>{fmtDec(profile.dem.razonDependencia, 1)}%</strong>
            </div>
            <div className="ficha-flat-item">
              <span>Mujeres 15–49</span>
              <strong>{fmtPct(profile.dem.pctMujeresFertiles)}</strong>
            </div>
          </div>

          <div className="parish-age-row">
            <span>0–14: <strong>{fmtPct(profile.dem.pctJovenes)}</strong></span>
            <span>15–64: <strong>{fmtPct(profile.dem.pctAdultos)}</strong></span>
            <span>65+: <strong>{fmtPct(profile.dem.pctMayores)}</strong></span>
            <span>Modal: <strong>{profile.modalGroup}</strong></span>
          </div>

          <div className="ficha-mini-pyr">
            <div className="parish-ind-title">Estructura etaria quinquenal</div>
            {profile.bands.map((b) => (
              <div key={b.label} className="mini-pyr-row">
                <div
                  className="mini-pyr-left"
                  title={`${b.label} · Hombres: ${fmtInt(b.h)} (${fmtPct(safeDiv(b.h, profile.dem.total))})`}
                >
                  <div className="mini-pyr-bar male" style={{ width: `${(b.h / profile.bandMax) * 100}%` }} />
                </div>
                <span className="mini-pyr-lbl">{b.label}</span>
                <div
                  className="mini-pyr-right"
                  title={`${b.label} · Mujeres: ${fmtInt(b.m)} (${fmtPct(safeDiv(b.m, profile.dem.total))})`}
                >
                  <div className="mini-pyr-bar female" style={{ width: `${(b.m / profile.bandMax) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {fichaTab === 'vivienda' && (
        <div className="ficha-tab-body">
          <div>
            <div className="parish-ind-title u-mb-5">Condición de ocupación ({fmtInt(profile.vivCur)} viv.)</div>
            <div className="ficha-stacked-bar">
              {profile.occ.map((seg) => (
                <div
                  key={seg.label}
                  style={{ width: `${seg.pct * 100}%`, background: seg.color }}
                  title={`${seg.label}: ${fmtPct(seg.pct)}`}
                />
              ))}
            </div>
            <div className="ficha-occ-legend">
              {profile.occ.map((seg) => (
                <span key={seg.label}>
                  <i style={{ background: seg.color }} /> {seg.label} <strong>{fmtPct(seg.pct, 0)}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="ficha-flat-strip cols-4">
            {profile.tiposViv.map((t) => (
              <div key={t.label} className="ficha-flat-item">
                <span>{t.label}</span>
                <strong>{fmtPct(t.pct, 1)}</strong>
              </div>
            ))}
          </div>

          <div className="parish-ind-list">
            <div className="parish-ind-title">
              {profile.hasRef ? `Servicios básicos vs ${profile.refName}` : 'Servicios básicos'}
            </div>
            {profile.servicios.map((ind) => (
              <IndicatorBar key={ind.label} ind={ind} refShort={profile.refShort} refName={profile.refName} />
            ))}
          </div>
        </div>
      )}

      {fichaTab === 'hogares' && (
        <div className="ficha-tab-body">
          <div className="ficha-flat-strip cols-4">
            {profile.tiposHogar.map((th) => (
              <div key={th.label} className="ficha-flat-item">
                <span>{th.label}</span>
                <strong>{fmtPct(th.pct, 0)}</strong>
              </div>
            ))}
          </div>

          <div className="ficha-flat-strip cols-2">
            <div className="ficha-flat-item">
              <span>Baño exclusivo</span>
              <strong>{fmtPct(profile.banoExcl)}</strong>
            </div>
            <div className="ficha-flat-item">
              <span>Cocina exclusiva</span>
              <strong>{fmtPct(profile.cocExcl)}</strong>
            </div>
          </div>

          <div className="parish-ind-list">
            <div className="parish-ind-title">
              {profile.hasRef ? `TIC y Equipamiento vs ${profile.refName}` : 'TIC y Equipamiento'}
            </div>
            <div className="ficha-two-col-bars">
              {profile.equip.map((ind) => (
                <IndicatorBar key={ind.label} ind={ind} refShort={profile.refShort} refName={profile.refName} />
              ))}
            </div>
          </div>
        </div>
      )}

      <Link to={`${FICHA_CTA[fichaTab].to}${queryString}`} className="ficha-single-cta">
        <span>{FICHA_CTA[fichaTab].label}</span>
        <ArrowUpRight size={14} strokeWidth={2.2} />
      </Link>
    </div>
  );
});
