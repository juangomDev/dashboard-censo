import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canCompareCensusesForMode,
  filterEditionsForMode,
  parseCensusMode,
  resolveActiveEdition,
  resolveCompareMode,
  shouldShowCensusSelector,
} from './censusMode.ts';

const SAMPLE_EDITIONS = [
  { year: '2024', isDefault: true, shortLabel: 'Censo 2024' },
  { year: '2011', isDefault: false, shortLabel: 'Censo 2011' },
  { year: '2001', isDefault: false, shortLabel: 'Censo 2001' },
] as const;

describe('parseCensusMode', () => {
  it('reconoce single-2024 ignorando espacios y mayúsculas', () => {
    assert.equal(parseCensusMode('single-2024'), 'single-2024');
    assert.equal(parseCensusMode('  SINGLE-2024 '), 'single-2024');
  });

  it('usa multi como valor por defecto ante vacío o valores desconocidos', () => {
    assert.equal(parseCensusMode(undefined), 'multi');
    assert.equal(parseCensusMode(''), 'multi');
    assert.equal(parseCensusMode('multi'), 'multi');
    assert.equal(parseCensusMode('otro'), 'multi');
  });
});

describe('filterEditionsForMode', () => {
  it('en single-2024 deja únicamente la edición 2024 marcada como default', () => {
    const nonDefault2024 = [
      { year: '2011', isDefault: true, shortLabel: 'Censo 2011' },
      { year: '2024', isDefault: false, shortLabel: 'Censo 2024' },
      { year: '2001', isDefault: false, shortLabel: 'Censo 2001' },
    ];
    const filtered = filterEditionsForMode(nonDefault2024, 'single-2024');
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].year, '2024');
    assert.equal(filtered[0].isDefault, true);
  });

  it('en multi conserva todas las ediciones recibidas', () => {
    const filtered = filterEditionsForMode(SAMPLE_EDITIONS, 'multi');
    assert.deepEqual(
      filtered.map((e) => e.year),
      ['2024', '2011', '2001']
    );
  });
});

describe('resolveActiveEdition', () => {
  it('en single-2024 ignora parámetros URL de censos históricos y devuelve 2024', () => {
    const active = resolveActiveEdition(SAMPLE_EDITIONS, '2011', 'single-2024');
    assert.equal(active.year, '2024');
    const active2001 = resolveActiveEdition(SAMPLE_EDITIONS, '2001', 'single-2024');
    assert.equal(active2001.year, '2024');
  });

  it('en multi respeta el año solicitado por URL si existe o cae en el default', () => {
    assert.equal(resolveActiveEdition(SAMPLE_EDITIONS, '2011', 'multi').year, '2011');
    assert.equal(resolveActiveEdition(SAMPLE_EDITIONS, '2001', 'multi').year, '2001');
    assert.equal(resolveActiveEdition(SAMPLE_EDITIONS, '1990', 'multi').year, '2024');
    assert.equal(resolveActiveEdition(SAMPLE_EDITIONS, null, 'multi').year, '2024');
  });
});

describe('canCompareCensusesForMode y resolveCompareMode', () => {
  it('en single-2024 bloquea siempre la comparación entre censos incluso si la URL pide cmpMode=censos', () => {
    assert.equal(canCompareCensusesForMode('single-2024', 3), false);
    assert.equal(resolveCompareMode('single-2024', 3, 'censos'), 'territorios');
    assert.equal(resolveCompareMode('single-2024', 1, 'censos'), 'territorios');
  });

  it('en multi habilita cmpMode=censos solo cuando existen al menos 2 ediciones', () => {
    assert.equal(canCompareCensusesForMode('multi', 3), true);
    assert.equal(canCompareCensusesForMode('multi', 1), false);
    assert.equal(resolveCompareMode('multi', 3, 'censos'), 'censos');
    assert.equal(resolveCompareMode('multi', 3, 'territorios'), 'territorios');
    assert.equal(resolveCompareMode('multi', 3, null), 'territorios');
    assert.equal(resolveCompareMode('multi', 1, 'censos'), 'territorios');
  });
});

describe('shouldShowCensusSelector', () => {
  it('oculta el selector en single-2024 o cuando solo hay una edición', () => {
    assert.equal(shouldShowCensusSelector('single-2024', 1), false);
    assert.equal(shouldShowCensusSelector('single-2024', 3), false);
    assert.equal(shouldShowCensusSelector('multi', 1), false);
  });

  it('muestra el selector en multi cuando hay 2 o más ediciones', () => {
    assert.equal(shouldShowCensusSelector('multi', 2), true);
    assert.equal(shouldShowCensusSelector('multi', 3), true);
  });
});
