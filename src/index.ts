import { EnergyFlowCard } from './card/EnergyFlowCard';
import { EnergyFlowCardEditor } from './editor/EnergyFlowCardEditor';
import { documentLanguage, t } from './helpers/i18n';

declare global {
  interface Window {
    customCards?: { type: string; name: string; description: string; preview?: boolean; documentationURL?: string }[];
  }
}

if (!customElements.get('energy-flow-card-pro')) customElements.define('energy-flow-card-pro', EnergyFlowCard);
if (!customElements.get('energy-flow-card-pro-editor')) customElements.define('energy-flow-card-pro-editor', EnergyFlowCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'energy-flow-card-pro')) {
  window.customCards.push({
    type: 'energy-flow-card-pro',
    name: 'Energy Flow Card Pro',
    description: t('card_description', documentLanguage()),
    preview: true,
  });
}

console.info('%c ENERGY-FLOW-CARD-PRO %c 1.1.0 ', 'color:#fff;background:#33b07a;font-weight:600', 'color:#33b07a');
