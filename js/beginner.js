"use strict";
/* ---------- простые пьесы для начинающих: общественное достояние, аранжировки свои ---------- */
// ноты: «e4/4» — ми первой октавы, четверть; «/4.» с точкой; «r/4» пауза; такты разделены «|»
const EASY = [
  // уровень 1: правая рука, пять нот от до до соль
  {level:1, title:"Первые три ноты", who:"Для урока", bpm:80, fingers:true, hint:"Только до, ре, ми. Пальцы 1-2-3, рука почти не двигается.",
   right:"c4/4 d4/4 e4/2 | e4/4 d4/4 c4/2 | c4/4 d4/4 e4/4 d4/4 | c4/1"},
  {level:1, title:"Шаги вверх и вниз", who:"Для урока", bpm:80, fingers:true, hint:"Пять нот подряд: вверх от до до соль и обратно.",
   right:"c4/4 d4/4 e4/4 f4/4 | g4/2 g4/2 | g4/4 f4/4 e4/4 d4/4 | c4/1"},
  {level:1, title:"Прыжки через ноту", who:"Для урока", bpm:76, fingers:true, hint:"Играем через одну клавишу: пальцы 1-3-5-3.",
   right:"c4/4 e4/4 g4/4 e4/4 | d4/4 f4/4 g4/4 f4/4 | c4/4 e4/4 g4/4 e4/4 | c4/1"},
  {level:1, title:"Эхо", who:"Для урока", bpm:84, fingers:true, hint:"Вторая фраза повторяет первую. Считайте: раз, два, три, четыре.",
   right:"e4/4 e4/4 d4/2 | e4/4 e4/4 d4/2 | c4/4 d4/4 e4/4 d4/4 | c4/1"},
  {level:1, title:"Маленький марш", who:"Для урока", bpm:90, fingers:true, hint:"Четыре восьмые длятся столько же, сколько две четверти: играйте их вдвое быстрее.",
   right:"c4/4 c4/4 g4/4 g4/4 | e4/8 e4/8 e4/8 e4/8 d4/2 | f4/4 f4/4 e4/4 e4/4 | d4/4 d4/4 c4/2"},
  {level:1, title:"Колыбельная на три", who:"Для урока", bpm:72, meter:[3,4], fingers:true, hint:"Размер три четверти: раз-два-три. Первая доля чуть сильнее.",
   right:"e4/2 d4/4 | c4/2. | d4/2 e4/4 | d4/2. | e4/2 g4/4 | e4/2 d4/4 | c4/2."},
  {level:1, title:"Лесенка восьмыми", who:"Для урока", bpm:70, fingers:true, hint:"Ровные восьмые вверх и вниз, потом пауза на две доли.",
   right:"c4/8 d4/8 e4/8 f4/8 g4/8 f4/8 e4/8 d4/8 | c4/2 r/2"},
  {level:1, title:"Пауза тоже музыка", who:"Для урока", bpm:80, fingers:true, hint:"Пауза значит молчать. Руку поднимите, но долю считайте.",
   right:"c4/4 r/4 c4/4 r/4 | e4/4 r/4 e4/4 r/4 | g4/4 e4/4 c4/2"},
  {level:1, title:"Дождинки", who:"Для урока", bpm:84, fingers:true, hint:"Короткие капли: пальцы 5-3-5-3, потом 4-2-4-2.",
   right:"g4/4 e4/4 g4/4 e4/4 | f4/4 d4/4 f4/4 d4/4 | e4/4 d4/4 c4/2 | c4/1"},
  {level:1, title:"Кукушка", who:"Для урока", bpm:76, fingers:true, hint:"Два звука, как кукушка: соль-ми. Повторяйте ровно.",
   right:"g4/4 e4/4 g4/4 e4/4 | g4/4 e4/4 g4/2 | g4/4 e4/4 g4/4 e4/4 | c4/1"},
  {level:1, title:"Весёлая зарядка", who:"Для урока", bpm:84, fingers:true, hint:"Восьмые через ноту: до-ми, ре-фа, ми-соль. Играйте ровно.",
   right:"c4/8 e4/8 c4/8 e4/8 d4/8 f4/8 d4/8 f4/8 | e4/8 g4/8 e4/8 g4/8 c4/2 | g4/8 f4/8 e4/8 d4/8 c4/4 c4/4 | c4/1"},
  {level:1, title:"Горячие булочки", who:"Народная", bpm:80, fingers:true, hint:"Три ноты: ми, ре, до. Правая рука, пальцы 3-2-1.",
   right:"e4/4 d4/4 c4/2 | e4/4 d4/4 c4/2 | c4/8 c4/8 c4/8 c4/8 d4/8 d4/8 d4/8 d4/8 | e4/4 d4/4 c4/2"},
  {level:1, title:"У Мэри был барашек", who:"Народная", bpm:90, fingers:true, hint:"Пять нот на одной позиции руки: от до до соль.",
   right:"e4/4 d4/4 c4/4 d4/4 | e4/4 e4/4 e4/2 | d4/4 d4/4 d4/2 | e4/4 g4/4 g4/2 | e4/4 d4/4 c4/4 d4/4 | e4/4 e4/4 e4/4 e4/4 | d4/4 d4/4 e4/4 d4/4 | c4/1"},
  {level:1, title:"При свете луны", who:"Французская народная", bpm:80, fingers:true, hint:"Лёгкая мелодия из пяти нот, тренируем ровный счёт.",
   right:"c4/4 c4/4 c4/4 d4/4 | e4/2 d4/2 | c4/4 e4/4 d4/4 d4/4 | c4/1"},
  {level:1, title:"Братец Яков", who:"Французская народная", bpm:100, fingers:true, hint:"Каждая фраза играется дважды. Следите за пальцами: 1-2-3-1.",
   right:"c4/4 d4/4 e4/4 c4/4 | c4/4 d4/4 e4/4 c4/4 | e4/4 f4/4 g4/2 | e4/4 f4/4 g4/2 | g4/8 a4/8 g4/8 f4/8 e4/4 c4/4 | g4/8 a4/8 g4/8 f4/8 e4/4 c4/4 | c4/4 g3/4 c4/2 | c4/4 g3/4 c4/2"},
  {level:1, title:"Бубенчики (упрощённо)", who:"Пирпонт", bpm:100, fingers:true, hint:"Припев в упрощённом виде. Три одинаковые ноты подряд: считайте внимательно.",
   right:"e4/4 e4/4 e4/2 | e4/4 e4/4 e4/2 | e4/4 g4/4 c4/4. d4/8 | e4/1 | f4/4 f4/4 f4/4. f4/8 | f4/4 e4/4 e4/4 e4/8 e4/8 | e4/4 d4/4 d4/4 e4/4 | d4/2 g4/2"},
  // уровень 2: две руки, левая держит основу
  {level:2, title:"Утро", who:"Для урока", bpm:84, hint:"Левая рука играет длинные звуки, пока правая поёт мелодию.",
   right:"c4/4 e4/4 g4/4 e4/4 | f4/4 a4/4 g4/2 | e4/4 g4/4 c5/4 g4/4 | f4/4 d4/4 c4/2", left:"c3/1 | f2/2 g2/2 | c3/1 | f2/2 c3/2"},
  {level:2, title:"Дождик", who:"Для урока", bpm:80, meter:[3,4], hint:"Три четверти. В левой руке один звук на такт: он держится все три доли.",
   right:"e4/4 e4/4 e4/4 | d4/4 d4/4 d4/4 | c4/4 e4/4 g4/4 | c5/2.", left:"c3/2. | g2/2. | c3/2. | c3/2."},
  {level:2, title:"Танец гнома", who:"Для урока", bpm:92, hint:"Восьмые в правой, длинные звуки в левой. Играйте легко.",
   right:"g4/8 e4/8 g4/8 e4/8 c4/4 c4/4 | a4/8 f4/8 a4/8 f4/8 d4/4 d4/4 | g4/8 e4/8 g4/8 e4/8 c4/4 c4/4 | d4/4 g3/4 c4/2", left:"c3/2 e3/2 | f2/2 d3/2 | c3/2 e3/2 | g2/2 c3/2"},
  {level:2, title:"Колокольчик", who:"Для урока", bpm:76, hint:"Правая рука выше: ноты звучат как звон. Левая очень тихо.",
   right:"c5/4 g4/4 e4/4 g4/4 | c5/4 g4/4 e4/4 g4/4 | d5/4 b4/4 g4/4 b4/4 | c5/1", left:"c3/1 | c3/1 | g2/1 | c3/1"},
  {level:2, title:"Вальс на ладони", who:"Для урока", bpm:84, meter:[3,4], hint:"Каждый такт в левой руке меняет аккорд: до, ми, фа, соль.",
   right:"c4/4 e4/4 g4/4 | c5/2 g4/4 | a4/4 f4/4 c4/4 | g4/2.", left:"c3/2. | e3/2. | f2/2. | g2/2."},
  {level:2, title:"Спокойное море", who:"Для урока", bpm:66, hint:"Всё плавно, половинные ноты. Слушайте, как звуки сливаются.",
   right:"e4/2 g4/2 | f4/2 a4/2 | g4/2 e4/2 | c4/1", left:"c3/1 | f2/1 | g2/1 | c3/1"},
  {level:2, title:"Ветерок (соль мажор)", who:"Для урока", bpm:84, key:"1s", hint:"Один диез в начале строки: все «фа» играются как фа-диез (чёрная клавиша).",
   right:"g4/4 b4/4 d5/4 b4/4 | a4/4 f4/4 d4/2 | g4/4 b4/4 d5/4 g5/4 | d5/2 g4/2", left:"g2/1 | d3/1 | g2/1 | g2/2 d3/2"},
  {level:2, title:"Тихий вечер (фа мажор)", who:"Для урока", bpm:72, key:"1f", hint:"Один бемоль в начале строки: все «си» играются как си-бемоль (чёрная клавиша).",
   right:"f4/4 a4/4 c5/4 a4/4 | b4/4 g4/4 c5/2 | f4/4 a4/4 c5/4 f5/4 | c5/2 f4/2", left:"f2/1 | c3/1 | f2/1 | f2/2 c3/2"},
  {level:2, title:"Прогулка по парку", who:"Для урока", bpm:88, hint:"Правая рука шагает по ступеням, левая меняет основу каждые две доли.",
   right:"c4/4 d4/4 e4/4 g4/4 | a4/4 g4/4 e4/2 | f4/4 e4/4 d4/4 f4/4 | e4/4 d4/4 c4/2", left:"c3/1 | a2/2 e3/2 | f2/2 g2/2 | c3/2 g2/2"},
  {level:2, title:"Звёздное небо", who:"Для урока", bpm:66, meter:[3,4], hint:"Медленный вальс. В левой руке один звук на три доли.",
   right:"g4/2 e4/4 | c5/2. | b4/2 g4/4 | d5/2.", left:"c3/2. | c3/2. | g2/2. | g2/2."},
  {level:2, title:"Танец пингвинов", who:"Для урока", bpm:96, hint:"Две короткие ноты и одна длиннее: раз-и, два. Левая простая.",
   right:"c4/8 c4/8 g4/4 c4/8 c4/8 g4/4 | f4/8 f4/8 a4/4 g4/2 | e4/8 e4/8 g4/4 e4/8 e4/8 g4/4 | d4/4 g3/4 c4/2", left:"c3/2 c3/2 | f2/2 c3/2 | c3/2 c3/2 | g2/2 c3/2"},
  {level:2, title:"Рассвет (ре мажор)", who:"Для урока", bpm:76, key:"2s", hint:"Два диеза: все «фа» и все «до» играются на чёрных клавишах.",
   right:"d4/4 f4/4 a4/4 f4/4 | e4/4 g4/4 a4/2 | a4/4 c5/4 a4/4 e4/4 | d4/1", left:"d3/1 | a2/1 | a2/1 | d3/1"},
  {level:2, title:"Лёгкий шаг (си-бемоль мажор)", who:"Для урока", bpm:80, key:"2f", hint:"Два бемоля: все «си» и все «ми» играются на чёрных клавишах.",
   right:"b3/4 d4/4 f4/4 d4/4 | e4/4 c4/4 f4/2 | b3/4 d4/4 f4/4 d4/4 | b3/1", left:"b2/1 | f2/1 | b2/1 | b2/1"},
  {level:2, title:"Мерцай, мерцай, звёздочка", who:"Народная", bpm:90, hint:"Правая рука играет мелодию, левая отмечает основные звуки. Обратите внимание на сдвиг руки на ноту ля.",
   right:"c4/4 c4/4 g4/4 g4/4 | a4/4 a4/4 g4/2 | f4/4 f4/4 e4/4 e4/4 | d4/4 d4/4 c4/2 | g4/4 g4/4 f4/4 f4/4 | e4/4 e4/4 d4/2 | g4/4 g4/4 f4/4 f4/4 | e4/4 e4/4 d4/2 | c4/4 c4/4 g4/4 g4/4 | a4/4 a4/4 g4/2 | f4/4 f4/4 e4/4 e4/4 | d4/4 d4/4 c4/2",
   left:"c3/1 | f2/2 c3/2 | f2/2 c3/2 | g2/2 c3/2 | c3/2 f2/2 | c3/2 g2/2 | c3/2 f2/2 | c3/2 g2/2 | c3/1 | f2/2 c3/2 | f2/2 c3/2 | g2/2 c3/2"},
  {level:2, title:"Ода к радости (тема)", who:"Бетховен", bpm:100, hint:"Знаменитая тема. Точка после ноты удлиняет её наполовину.",
   right:"e4/4 e4/4 f4/4 g4/4 | g4/4 f4/4 e4/4 d4/4 | c4/4 c4/4 d4/4 e4/4 | e4/4. d4/8 d4/2 | e4/4 e4/4 f4/4 g4/4 | g4/4 f4/4 e4/4 d4/4 | c4/4 c4/4 d4/4 e4/4 | d4/4. c4/8 c4/2",
   left:"c3/1 | c3/1 | c3/2 g2/2 | c3/2 g2/2 | c3/1 | c3/1 | c3/2 g2/2 | g2/2 c3/2"},
  // уровень 3: левая играет перебор
  {level:3, title:"Прогулка", who:"Для урока", bpm:84, hint:"Перебор: низкий, высокий, средний, высокий звук. Сначала разберите левую руку отдельно.",
   right:"e4/4 g4/4 e4/4 c4/4 | f4/4 a4/4 f4/4 d4/4 | e4/4 g4/4 e4/4 c4/4 | d4/4 b3/4 c4/2", alberti:"C | F | C | G C"},
  {level:3, title:"Грустная песенка (ля минор)", who:"Для урока", bpm:72, hint:"Минор звучит грустнее. Левая рука: ля, до, ре, ми.",
   right:"a4/4 a4/4 c5/4 a4/4 | g4/4 g4/4 e4/2 | f4/4 f4/4 a4/4 f4/4 | e4/4 e4/4 a4/2", alberti:"Am | C | Dm | Em Am"},
  {level:3, title:"Светлячки", who:"Для урока", bpm:80, hint:"Мелодия спускается по ступеням, а перебор мягко её поддерживает.",
   right:"c5/4 b4/4 a4/4 g4/4 | g4/4 f4/4 e4/4 d4/4 | a4/4 g4/4 f4/4 e4/4 | e4/4 d4/4 c4/2", alberti:"C | G | F | C"},
  {level:3, title:"Тихая река", who:"Для урока", bpm:80, hint:"Мелодия плавная, перебор не мешает ей. Левую играйте тише.",
   right:"e4/4 e4/4 g4/4 g4/4 | a4/4 g4/4 e4/2 | d4/4 d4/4 f4/4 f4/4 | e4/4 d4/4 c4/2", alberti:"C | Am C | F G | C"},
  {level:3, title:"Колыбельная дождя (ля минор)", who:"Для урока", bpm:68, hint:"Минорный перебор: ля, ре, ми минор. Играйте мягко.",
   right:"e4/4 a4/4 c5/4 b4/4 | a4/4 g4/4 e4/2 | f4/4 a4/4 c5/4 a4/4 | e4/2 a4/2", alberti:"Am | Am C | Dm | Em Am"},
  {level:3, title:"Мерцай, звёздочка с перебором", who:"Народная", bpm:80, hint:"Левая рука играет перебор: низкий, высокий, средний, высокий звук. Он звучит ровно и тихо, мелодия поверх.",
   right:"c4/4 c4/4 g4/4 g4/4 | a4/4 a4/4 g4/2 | f4/4 f4/4 e4/4 e4/4 | d4/4 d4/4 c4/2 | g4/4 g4/4 f4/4 f4/4 | e4/4 e4/4 d4/2 | g4/4 g4/4 f4/4 f4/4 | e4/4 e4/4 d4/2",
   alberti:"C | F C | F C | G C | C F | C G | C F | C G"},
  {level:3, title:"Ода к радости с перебором", who:"Бетховен", bpm:90, hint:"Та же тема, но левая рука играет аккорды по одному звуку: сначала разберите её отдельно.",
   right:"e4/4 e4/4 f4/4 g4/4 | g4/4 f4/4 e4/4 d4/4 | c4/4 c4/4 d4/4 e4/4 | e4/4. d4/8 d4/2 | e4/4 e4/4 f4/4 g4/4 | g4/4 f4/4 e4/4 d4/4 | c4/4 c4/4 d4/4 e4/4 | d4/4. c4/8 c4/2",
   alberti:"C | C | C G | C G | C | C | C G | G C"},
  // уровень 4: левая рука играет аккорды
  {level:4, title:"Торжественный выход", who:"Для урока", bpm:80, hint:"В левой руке трезвучия: три звука нажимаются вместе, пальцы 5-3-1.",
   right:"c4/4 e4/4 g4/4 c5/4 | b4/4 g4/4 d5/2 | c5/4 g4/4 e4/4 g4/4 | c5/1", left:"c3+e3+g3/1 | g2+b2+d3/1 | c3+e3+g3/2 c3+e3+g3/2 | c3+e3+g3/1"},
  {level:4, title:"Вальс «Ум-па-па»", who:"Для урока", bpm:96, meter:[3,4], hint:"Левая рука: низкий звук, потом два раза аккорд. Это «ум-па-па» всех вальсов.",
   right:"e4/4 g4/4 e4/4 | f4/4 a4/4 f4/4 | g4/4 b4/4 g4/4 | c5/2.", left:"c3/4 e3+g3/4 e3+g3/4 | f2/4 a2+c3/4 a2+c3/4 | g2/4 b2+d3/4 b2+d3/4 | c3/4 e3+g3/4 e3+g3/4"},
  {level:4, title:"Эхо в горах", who:"Для урока", bpm:72, hint:"Левая рука играет по два звука сразу. Слушайте, чтобы они звучали вместе.",
   right:"g4/2 e4/2 | f4/2 d4/2 | e4/4 f4/4 g4/4 a4/4 | g4/1", left:"c3+e3/1 | g2+b2/1 | f2+a2/2 c3+e3/2 | c3+e3+g3/1"},
  {level:4, title:"Марш деревянных солдатиков", who:"Для урока", bpm:100, hint:"Чёткий марш: левая рука отбивает низкий звук и аккорд по очереди.",
   right:"c4/4 c4/4 e4/4 e4/4 | g4/4 g4/4 e4/2 | f4/4 f4/4 d4/4 d4/4 | e4/4 d4/4 c4/2", left:"c3/4 e3+g3/4 c3/4 e3+g3/4 | c3/4 e3+g3/4 c3/4 e3+g3/4 | f2/4 a2+c3/4 f2/4 a2+c3/4 | g2/4 b2+d3/4 c3/2"},
  {level:4, title:"Прозрачный ручей (соль мажор)", who:"Для урока", bpm:84, key:"1s", hint:"Помните про фа-диез: он и в правой, и в левой руке.",
   right:"d5/8 b4/8 g4/8 b4/8 d5/2 | c5/8 a4/8 f4/8 a4/8 d5/2 | b4/4 g4/4 d4/4 g4/4 | g4/1", left:"g2+b2+d3/1 | d3+f3+a3/1 | g2+b2+d3/2 d3+g3/2 | g2+b2+d3/1"},
  {level:4, title:"Грусть в ля миноре", who:"Для урока", bpm:68, hint:"Три аккорда: ля минор, ми минор, фа мажор. Играйте негромко.",
   right:"e4/4 a4/4 c5/4 a4/4 | b4/4 g4/4 e4/2 | f4/4 a4/4 c5/4 a4/4 | e4/2 a4/2", left:"a2+c3+e3/1 | e3+g3+b3/1 | f2+a2+c3/1 | a2+c3+e3/1"},
  {level:4, title:"Королевский бал", who:"Для урока", bpm:84, hint:"Торжественно: левая рука берёт трезвучия, правая играет мелодию.",
   right:"g4/4 g4/4 c5/4 c5/4 | b4/4 a4/4 g4/2 | f4/4 f4/4 a4/4 a4/4 | g4/2 c5/2", left:"c3+e3+g3/1 | g2+b2+d3/1 | f2+a2+c3/1 | g2+b2+d3/2 c3+e3+g3/2"},
  {level:4, title:"Вальс цветов", who:"Для урока", bpm:92, meter:[3,4], hint:"Левая рука: звук внизу и два аккорда. Первая доля чуть сильнее.",
   right:"c5/2 b4/4 | a4/2 g4/4 | f4/2 a4/4 | g4/2.", left:"c3/4 e3+g3/4 e3+g3/4 | a2/4 c3+e3/4 c3+e3/4 | f2/4 a2+c3/4 a2+c3/4 | g2/4 b2+d3/4 b2+d3/4"},
  {level:4, title:"Бродячий музыкант", who:"Для урока", bpm:84, hint:"Левая рука чередует низкий звук и аккорд, как гитара.",
   right:"a4/4 a4/4 e4/4 a4/4 | c5/4 b4/4 a4/2 | g4/4 g4/4 d4/4 g4/4 | b4/4 a4/4 g4/2", left:"a2/4 c3+e3/4 a2/4 c3+e3/4 | a2/4 c3+e3/4 a2/4 c3+e3/4 | g2/4 b2+d3/4 g2/4 b2+d3/4 | g2/4 b2+d3/4 g2/2"}];

const ALBERTI = {C:["c3","g3","e3","g3"], F:["f2","c3","a2","c3"], G:["g2","d3","b2","d3"], Am:["a2","e3","c3","e3"], Dm:["d3","a3","f3","a3"], Em:["e3","b3","g3","b3"]};
const DURS = {"1":'dur="1"', "2":'dur="2"', "4":'dur="4"', "8":'dur="8"'};
const FINGER_OF = {c:1, d:2, e:3, f:4, g:5};
// один такт строкой -> [{pname, oct, dur, dots, rest}]
function parseBar(text){
  return text.trim().split(/\s+/).map(tok => {
    const [pitch, d] = tok.split("/"), dots = d.endsWith("."), dur = d.replace(".", "");
    if (pitch.includes("+")) return {chord:pitch.split("+").map(x => ({pname:x[0], oct:+x.slice(1)})), dur, dots};
    return pitch === "r" || pitch === "" ? {rest:true, dur, dots} : {pname:pitch[0], oct:+pitch.slice(1), dur, dots};
  });
}
const barBeats = list => list.reduce((s, e) => s + 4 / +e.dur * (e.dots ? 1.5 : 1), 0);
let KEY = "0";
const KEYACC = {"1s":{f:"s"}, "1f":{b:"f"}, "2s":{f:"s", c:"s"}, "2f":{b:"f", e:"f"}};
function barXml(list, left, fingers, ids){
  let out = "", run = [];
  const flush = () => { if (run.length) { out += run.length > 1 ? `<beam>${run.join("")}</beam>` : run[0]; run = []; } };
  for (const e of list) {
    const dur = `dur="${e.dur}"${e.dots ? ' dots="1"' : ""}`;
    if (e.rest) { flush(); out += `<rest ${dur}/>`; continue; }
    if (e.chord) {
      const inner = e.chord.map(c => `<note xml:id="e${ids.n++}" pname="${c.pname}" oct="${c.oct}"${KEYACC[KEY]?.[c.pname] ? ` accid.ges="${KEYACC[KEY][c.pname]}"` : ""}/>`).join("");
      const x = `<chord ${dur}>${inner}</chord>`;
      if (e.dur === "8") run.push(x); else { flush(); out += x; }
      if (run.length === 4) flush();
      continue;
    }
    const id = "e" + ids.n++, xml = `<note xml:id="${id}" ${dur} pname="${e.pname}" oct="${e.oct}"${KEYACC[KEY]?.[e.pname] ? ` accid.ges="${KEYACC[KEY][e.pname]}"` : ""}/>`;
    if (fingers && FINGER_OF[e.pname] && e.oct === 4) ids.fings.push(`<fing startid="#${id}" staff="1" place="above">${FINGER_OF[e.pname]}</fing>`);
    if (e.dur === "8") run.push(xml); else { flush(); out += xml; }
    if (run.length === 4) flush();
  }
  flush(); return out;
}
function easyBuild(p){
  KEY = p.key || "0";
  const right = p.right.split("|").map(parseBar), left = p.left ? p.left.split("|").map(parseBar) : null;
  const alberti = p.alberti ? p.alberti.split("|").map(bar => { const chords = bar.trim().split(/\s+/); const figs = chords.length === 1 ? [ALBERTI[chords[0]], ALBERTI[chords[0]]] : chords.map(c => ALBERTI[c]); return figs.map(f => f.map(n => ({pname:n[0], oct:+n[1], dur:"8"}))); }) : null;
  const ids = {n:0, fings:[]};
  const body = right.map((bar, i) => {
    const staff1 = barXml(bar, false, p.fingers, ids);
    const bars = ids.fings.splice(0).join("");
    let staff2 = "<mRest/>";
    if (left) staff2 = barXml(left[i], true, false, ids);
    else if (alberti) staff2 = alberti[i].map(f => `<beam>${barXml(f, true, false, ids).replace(/<\/?beam>/g, "")}</beam>`).join("");
    return `<measure n="${i + 1}"${i === right.length - 1 ? ' right="end"' : ""}><staff n="1"><layer n="1">${staff1}</layer></staff><staff n="2"><layer n="1">${staff2}</layer></staff>${bars}</measure>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef meter.count="${(p.meter || [4, 4])[0]}" meter.unit="${(p.meter || [4, 4])[1]}" keysig="${p.key || "0"}" midi.bpm="${p.bpm}"><staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/><staffDef n="2" lines="5" clef.shape="F" clef.line="4"/></staffGrp></scoreDef><section>${body}</section></score></mdiv></body></music></mei>`;
}
const LEVELS = {1:"Уровень 1. Правая рука", 2:"Уровень 2. Две руки", 3:"Уровень 3. Перебор в левой", 4:"Уровень 4. Аккорды в левой"};
const easyTitle = p => `${p.who}, «${p.title}»`;
function easyList(){
  $("easyPieces").innerHTML = "";
  for (const level of [1, 2, 3, 4]) {
    const group = EASY.filter(p => p.level === level), d = make("details", undefined, "lvl");
    d.open = $("easyPieces").dataset["o" + level] === "1" || level === 1 && !$("easyPieces").dataset.set;
    const sum = make("summary"); sum.innerHTML = `<span>${LEVELS[level]}</span><span class="sc">${totalStars(group.map(easyTitle))} / ${group.length * 3} ${starsHtml(1).replace("stars", "stars one")}</span>`;
    d.append(sum);
    group.forEach(p => {
      const best = bestOf(easyTitle(p)), b = make("button", undefined, "piece");
      b.innerHTML = `<span class="txt"><b>${p.title}</b><span>${p.who}${best ? ", рекорд " + best.points : ""}</span></span>${starsHtml(best?.stars || 0)}`;
      b.onclick = async () => { audio(); $("start").hidden = true; if (await openScore(easyBuild(p), easyTitle(p), false)) status(p.hint); };
      d.append(b);
    });
    d.addEventListener("toggle", () => { $("easyPieces").dataset.set = "1"; $("easyPieces").dataset["o" + level] = d.open ? "1" : "0"; });
    $("easyPieces").append(d);
  }
}
function openEasy(title){
  const p = EASY.find(x => x.title === title); if (!p) return;
  stop(); closePanels(); $("start").hidden = true; audio();
  openScore(easyBuild(p), easyTitle(p), false).then(ok => ok && status(p.hint));
}
easyList();
