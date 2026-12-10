import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateWaffle100,
  buildTopCategoryRows,
  computeGapStats,
  resolveValidYearPair,
  shortenMaterialLabel,
} from './compararMetrics.ts';

describe('allocateWaffle100', () => {
  it('reparte exactamente 100 cuadros usando residuo mayor', () => {
    const res = allocateWaffle100([33.33, 33.33, 33.34]);
    assert.equal(res.reduce((a, b) => a + b, 0), 100);
    assert.deepEqual(res, [33, 33, 34]);
  });

  it('retorna ceros cuando el total es 0 o negativo', () => {
    assert.deepEqual(allocateWaffle100([0, 0, 0]), [0, 0, 0]);
    assert.deepEqual(allocateWaffle100([-5, 0]), [0, 0]);
  });

  it('normaliza proporciones que no suman exactamente 100', () => {
    const res = allocateWaffle100([80, 10, 5, 5]);
    assert.equal(res.reduce((a, b) => a + b, 0), 100);
    assert.deepEqual(res, [80, 10, 5, 5]);
  });
});

describe('shortenMaterialLabel', () => {
  it('abrevia nombres largos oficiales sin exceder 20 caracteres', () => {
    assert.equal(shortenMaterialLabel('Material paredes Bloque, ladrillo o adobe frisado'), 'Bloque frisado');
    assert.equal(shortenMaterialLabel('Material techo Láminas metálicas (zinc, aluminio)'), 'Láminas de zinc');
    assert.equal(shortenMaterialLabel('Material piso Cerámica, mosaico, terracota, vinil'), 'Cerámica / vinil');
  });

  it('trunca cadenas desconocidas largas con elipsis a 20 caracteres', () => {
    const out = shortenMaterialLabel('Otro material constructivo extremadamente largo');
    assert.equal(out.length, 20);
    assert.ok(out.endsWith('…'));
  });
});

describe('buildTopCategoryRows', () => {
  it('ordena por el último censo, agrupa el resto en Otros y maneja años sin datos como null', () => {
    const years = ['2001', '2011', '2024'] as const;
    const sumsByYear = {
      '2001': { a: 0, b: 0, c: 0, d: 0 },
      '2011': { a: 50, b: 30, c: 15, d: 5 },
      '2024': { a: 60, b: 25, c: 10, d: 5 },
    };

    const rows = buildTopCategoryRows(
      sumsByYear,
      years,
      ['a', 'b', 'c', 'd'],
      (k) => `Cat ${k.toUpperCase()}`,
      2
    );

    assert.equal(rows.length, 3);
    assert.equal(rows[0].label, 'Cat A');
    assert.deepEqual(rows[0].values, [null, 50, 60]);
    assert.equal(rows[1].label, 'Cat B');
    assert.deepEqual(rows[1].values, [null, 30, 25]);
    assert.equal(rows[2].label, 'Otros');
    assert.deepEqual(rows[2].values, [null, 20, 15]);
  });
});

describe('computeGapStats', () => {
  it('calcula mínimo, promedio y máximo por año en una sola pasada sin ordenar', () => {
    const years = ['2001', '2024'] as const;
    const items = [
      {
        name: 'Estado A',
        points: [
          { year: '2001', x: 10, y: 50 },
          { year: '2024', x: 40, y: 70 },
        ],
      },
      {
        name: 'Estado B',
        points: [
          { year: '2001', x: 30, y: 20 },
          { year: '2024', x: 80, y: 90 },
        ],
      },
      {
        name: 'Estado C',
        points: [
          { year: '2001', x: 20, y: 35 },
          { year: '2024', x: 60, y: 80 },
        ],
      },
    ];

    const stats = computeGapStats(items, years, (p) => p.x);
    assert.equal(stats.length, 2);
    assert.deepEqual(stats[0], { year: '2001', min: 10, minName: 'Estado A', avg: 20, max: 30, maxName: 'Estado B' });
    assert.deepEqual(stats[1], { year: '2024', min: 40, minName: 'Estado A', avg: 60, max: 80, maxName: 'Estado B' });
  });
});

describe('resolveValidYearPair', () => {
  it('mantiene a < b automáticamente al cambiar el año base o final', () => {
    const years = ['2001', '2011', '2024', '2034'] as const;
    assert.deepEqual(resolveValidYearPair(years, { a: '2001', b: '2011' }, 'a', '2024'), { a: '2024', b: '2034' });
    assert.deepEqual(resolveValidYearPair(years, { a: '2024', b: '2034' }, 'b', '2011'), { a: '2001', b: '2011' });
    assert.deepEqual(resolveValidYearPair(years, { a: '2001', b: '2024' }, 'a', '2011'), { a: '2011', b: '2024' });
  });
});
