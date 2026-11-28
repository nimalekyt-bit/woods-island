import type { CharacterDefinition } from './catalog';
import { snowmanDrawing, frostDrawing, bullfinchDrawing, gingerDrawing, deerDrawing, pumpkinDrawing, foxDrawing } from './drawings/seasonal';
export { SEASONAL_IDS } from './seasonal-motion';
export const foxDefinition: CharacterDefinition = {
  id: 'fox',
  name: 'Лисичка',
  desc: 'Лесная лисичка с пушистым хвостом. Ушки настораживаются на события, хвост качается в такт музыке.',
  kind: 'slot',
  group: 'creatures',
  generic: true,
  colorArt: true,
  box: [-44, -46, 88, 92],
  puppet: foxDrawing,
  translations: {
    en: {
      name: 'Fox',
      desc: 'A woodland fox with a fluffy tail. Her ears perk up on events and her tail sways to the beat.',
    },
  },
};
export const seasonalDefinitions: CharacterDefinition[] = [
  {id:'snowman',name:'Снеговик',desc:'Лесной снеговик с жестяным ведром и тёплым шарфом. Морковка следит за курсором, ветки машут в такт музыке.',kind:'slot',group:'holiday',generic:true,colorArt:true,box:[-46,-54,92,99],puppet:snowmanDrawing,translations:{en:{name:'Snowman',desc:'A forest snowman in a tin bucket and a warm scarf. His carrot follows the cursor and his twig arms wave to the beat.'}}},
  {id:'frost',name:'Дед Мороз',desc:'Мягкая борода, румяные щёки и снежинка на шапке. Помпон подпрыгивает под музыку и опускается, когда остров засыпает.',kind:'slot',group:'holiday',generic:true,colorArt:true,box:[-43,-54,86,102],puppet:frostDrawing,translations:{en:{name:'Father Frost',desc:'A soft beard, rosy cheeks and a snowflake on his hat. The pompom bounces to the music and droops when the island sleeps.'}}},
  {id:'bullfinch',name:'Снегирь',desc:'Зимняя лесная птица с тёплой грудкой. Поёт в такт, следит за курсором и машет крыльями от хороших новостей.',kind:'slot',group:'holiday',generic:true,colorArt:true,box:[-42,-43,87,87],puppet:bullfinchDrawing,translations:{en:{name:'Bullfinch',desc:'A winter woodland bird with a warm red breast. Sings to the beat, follows the cursor and flutters at good news.'}}},
  {id:'ginger',name:'Пряник',desc:'Пряничный человечек с узором из глазури и двумя пуговками. Танцует, машет руками и радостно улыбается.',kind:'slot',group:'holiday',generic:true,colorArt:true,box:[-42,-48,84,94],puppet:gingerDrawing,translations:{en:{name:'Gingerbread man',desc:'A gingerbread man with icing patterns and two candy buttons. Dances, waves his arms and smiles at good news.'}}},
  {id:'deer',name:'Олень',desc:'Лесной олень с ветвистыми рогами и маленьким колокольчиком. Уши настораживаются, рога качаются под музыку.',kind:'slot',group:'holiday',generic:true,colorArt:true,box:[-40,-60,80,108],puppet:deerDrawing,translations:{en:{name:'Reindeer',desc:'A woodland reindeer with branching antlers and a small bell. His ears perk up and his antlers sway to the music.'}}},
  {id:'pumpkin',name:'Тыква',desc:'Уютный осенний фонарик с мягким тёплым свечением. Подмигивает и мерцает в такт музыке.',kind:'slot',group:'holiday',generic:true,colorArt:true,box:[-42,-48,84,92],puppet:pumpkinDrawing,translations:{en:{name:'Pumpkin',desc:'A cozy autumn lantern with a warm inner glow. Flickers and pulses gently to the beat.'}}},
];
