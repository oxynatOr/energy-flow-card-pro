import assert from 'node:assert/strict';
import test from 'node:test';
import { LANGUAGES, hassLanguage, t } from '../src/helpers/i18n';
import { ConfigError, normalizeConfig } from '../src/config/CardConfig';
import { formatPower } from '../src/helpers/stateHelper';
import { formatDuration } from '../src/renderer/NodeRenderer';

test('uses Dutch when Home Assistant language is Dutch', () => {
  assert.equal(t('current_power', 'nl-NL'), 'Huidig vermogen');
});

test('uses English when Home Assistant language is English', () => {
  assert.equal(t('current_power', 'en-GB'), 'Current power');
  assert.equal(t('energy_consumed_total', 'en-US'), 'Consumed in total');
});

test('locale language has priority over legacy language', () => {
  assert.equal(hassLanguage({ language: 'nl', locale: { language: 'en-GB' } }), 'en-GB');
  assert.equal(hassLanguage({ language: 'nl' }), 'nl');
});


test('phase graph labels are translated', () => {
  assert.equal(t('show_phases', 'nl-NL'), 'Toon fasen');
  assert.equal(t('show_phases', 'en-GB'), 'Show phases');
  assert.equal(t('phase_l1_power', 'nl'), 'L1 vermogen');
  assert.equal(t('phase_l1_power', 'en'), 'L1 power');
});

test('calculated L1 labels are translated', () => {
  assert.equal(t('phase_l1_power_calculated', 'nl-NL'), 'L1 vermogen (berekend)');
  assert.equal(t('phase_l1_power_calculated', 'en-GB'), 'L1 power (calculated)');
});


test('energy statistics labels are translated', () => {
  assert.equal(t('energy_costs', 'nl-NL'), 'Energie & kosten');
  assert.equal(t('period_month', 'en-GB'), 'This month');
  assert.equal(t('stat_net_cost', 'nl-NL'), 'Netto kosten');
});

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

test('every language has the same keys and placeholders as English', () => {
  const en = LANGUAGES.en!;
  for (const [code, messages] of Object.entries(LANGUAGES)) {
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(en).sort(), code);
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      assert.ok(messages[key].trim(), `${code}.${key} is empty`);
      assert.equal(placeholders(messages[key]), placeholders(en[key]), `${code}.${key}`);
    }
  }
});

test('German is used for German locales, English for unknown languages', () => {
  assert.equal(t('current_power', 'de-CH'), 'Aktuelle Leistung');
  assert.equal(t('current_power', 'de'), 'Aktuelle Leistung');
  assert.equal(t('current_power', 'fr'), 'Current power');
  assert.equal(t('does_not_exist', 'de'), 'does_not_exist');
});

test('placeholders are replaced', () => {
  assert.equal(t('err_group_size', 'de', { group: 'Büro' }), 'Gruppe "Büro" braucht mindestens zwei Geräte.');
});

test('configuration errors follow the requested language', () => {
  for (const [language, pattern] of [['de', /muss eine Liste sein/], ['nl', /moet een lijst zijn/], ['en', /must be a list/]] as const) {
    assert.throws(() => normalizeConfig({ nodes: 'x' }, language), (err: unknown) => err instanceof ConfigError && pattern.test(err.message));
  }
});

test('demo device names are translated and keep stable ids', () => {
  const de = normalizeConfig({ demo: true }, 'de');
  const nl = normalizeConfig({ demo: true }, 'nl');
  assert.deepEqual(de.nodes.map((n) => n.id), nl.nodes.map((n) => n.id));
  assert.equal(de.nodes.find((n) => n.id === 'bureau')?.name, 'Schreibtisch');
  const custom = normalizeConfig({ demo: true, connections: [{ from: 'home', to: 'Bureau' }] }, 'de');
  assert.equal(custom.connections[0]?.to, 'bureau');
});

test('numbers and durations use the language conventions', () => {
  assert.equal(formatPower(4250, 'kw', 'de-DE'), '4,25 kW');
  assert.equal(formatPower(4250, 'kw'), '4.25 kW');
  assert.equal(formatPower(4250, 'w', 'de-DE'), '4250 W');
  assert.equal(formatDuration(135, 'nl'), '2u 15m');
  assert.equal(formatDuration(135, 'de'), '2h 15m');
});
