import forkKnifeSvg from '@phosphor-icons/core/assets/fill/fork-knife-fill.svg?raw';
import coffeeSvg from '@phosphor-icons/core/assets/fill/coffee-fill.svg?raw';
import treeSvg from '@phosphor-icons/core/assets/fill/tree-fill.svg?raw';
import gameControllerSvg from '@phosphor-icons/core/assets/fill/game-controller-fill.svg?raw';
import soccerBallSvg from '@phosphor-icons/core/assets/fill/soccer-ball-fill.svg?raw';
import paletteSvg from '@phosphor-icons/core/assets/fill/palette-fill.svg?raw';
import starSvg from '@phosphor-icons/core/assets/fill/star-fill.svg?raw';

// Shared category look: sticker colour + Phosphor "fill" icon (rendered white on the sticker).
export const CATEGORY_META = {
  food: { color: '#ff2e88', icon: forkKnifeSvg },
  cafe: { color: '#ff7a3d', icon: coffeeSvg },
  outdoor: { color: '#2f9e4f', icon: treeSvg },
  gaming: { color: '#7b5cff', icon: gameControllerSvg },
  sports: { color: '#1f8fd1', icon: soccerBallSvg },
  creative: { color: '#ef8a00', icon: paletteSvg },
};
const EXTRA_ICONS = { star: starSvg };

/** Category key for icon/colour: cafés get a cup instead of cutlery. */
export function categoryKey(v) {
  if (v?.category === 'food' && /caf|coffee|tea|dessert|bakery|juice/i.test(String(v.subcategory || v.name || ''))) return 'cafe';
  return CATEGORY_META[v?.category] ? v.category : 'food';
}

/** Trusted, bundled Phosphor SVG markup for a category (or 'star'), tinted via currentColor. */
export function categoryIconSvg(key, color = '#fff') {
  const svg = EXTRA_ICONS[key] || (CATEGORY_META[key] || CATEGORY_META.food).icon;
  return svg.replace('<svg ', `<svg aria-hidden="true" focusable="false" style="color:${color}" `);
}
