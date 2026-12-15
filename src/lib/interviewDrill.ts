export type DrillCategory =
  | 'Тайминги & STA'
  | 'CDC & FIFO'
  | 'FSM & Конвейеры'
  | 'AMBA AXI / APB'
  | 'SystemVerilog & SVA'
  | 'RISC-V & Embedded C';

export interface InterviewDrillQuestion {
  id: string;
  category: DrillCategory;
  difficulty: 'Intern' | 'Junior' | 'Junior+';
  question: string;
  shortAnswer: string;
  whatYadroExpects: string;
  trapWarning: string;
}

export type DrillConfidence = 'known' | 'shaky' | 'forgot';

export interface DrillProgressMap {
  [questionId: string]: {
    confidence: DrillConfidence;
    attempts: number;
    lastReviewedIso: string;
  };
}

const LOCAL_DRILL_KEY = 'yadro_rtl_interview_drill_v1';

export function readDrillProgress(): DrillProgressMap {
  try {
    const raw = localStorage.getItem(LOCAL_DRILL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as DrillProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveDrillProgress(map: DrillProgressMap): void {
  try {
    localStorage.setItem(LOCAL_DRILL_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failure
  }
}

export const INTERVIEW_DRILL_QUESTIONS: InterviewDrillQuestion[] = [
  {
    id: 'q_sta_setup_hold',
    category: 'Тайминги & STA',
    difficulty: 'Intern',
    question: 'Setup violation vs Hold violation: какое из нарушений можно вылечить снижением тактовой частоты, а какое нет — и почему?',
    shortAnswer:
      'Setup violation лечится снижением частоты (увеличиваем период T_clk в неравенстве T_clk + T_skew ≥ T_cq + T_comb + T_setup). Hold violation от частоты НЕ зависит (T_cq + T_comb_min ≥ T_hold + T_skew): оно происходит на одном и том же фронте такта и лечится только добавлением задержки/буферов в путь данных или перестройкой clock tree.',
    whatYadroExpects: 'Точные формулы setup и hold, понимание знака clock skew и осознание, что hold в кремнии — фатальный баг (чип не заработает ни на какой частоте).',
    trapWarning: 'Многие путают знак skew или говорят «понизим частоту и всё починится» — на этом вопросе сразу отсеивают.',
  },
  {
    id: 'q_sta_clock_skew',
    category: 'Тайминги & STA',
    difficulty: 'Junior',
    question: 'Как положительный clock skew (capture clock приходит позже launch clock) влияет на Setup и Hold slack?',
    shortAnswer:
      'Положительный skew (T_capture − T_launch > 0) ПОМОГАЕТ Setup (даёт комбинационной логике больше времени до захвата), но УХУДШАЕТ Hold (предыдущее значение должно удерживаться дольше до прихода позднего capture-фронта).',
    whatYadroExpects: 'Умение вывести влияние прямо из уравнений, а не угадывать; упоминание техники useful skew.',
    trapWarning: 'Обязательно уточняйте определение знака skew (T_capture − T_launch), чтобы не разойтись с интервьюером в конвенции.',
  },
  {
    id: 'q_sta_sdc_cdc',
    category: 'Тайминги & STA',
    difficulty: 'Junior+',
    question: 'Почему для шины кода Грея в Async FIFO в SDC лучше использовать `set_max_delay -datapath_only`, а не просто `set_false_path`?',
    shortAnswer:
      '`set_false_path` полностью отключает контроль задержки пути: инструмент может развести разные биты указателя с перекосом больше периода приёмного клока, и свойство «меняется максимум 1 бит за такт» сломается. `set_max_delay -datapath_only` (обычно ≤ 1 периода быстрого клока) ограничивает разброс задержек между битами.',
    whatYadroExpects: 'Понимание, что Gray-код защищает только при условии skew между битами < 1 такта приёмника.',
    trapWarning: 'Ответ «на CDC всегда ставим false_path» — частый маркер отсутствия реальной практики STA.',
  },
  {
    id: 'q_sta_recovery_removal',
    category: 'Тайминги & STA',
    difficulty: 'Junior',
    question: 'Зачем нужен reset synchronizer (асинхронный assert, синхронный deassert) и что такое Recovery / Removal?',
    shortAnswer:
      'Асинхронное снятие сброса (deassert) рядом с фронтом такта нарушает Recovery/Removal тайминги: часть триггеров выйдет из сброса в текущем такте, часть — в следующем, сломав FSM/FIFO. Reset synchronizer (2-FF с асинхронным сбросом и входом `1\'b1`) гарантирует мгновенный вход в reset и синхронный выход.',
    whatYadroExpects: 'Умение нарисовать схему 2-FF reset bridge на доске за 30 секунд.',
    trapWarning: 'Не забывайте, что у каждого clock domain должен быть свой синхронизатор снятия сброса.',
  },
  {
    id: 'q_cdc_multibit',
    category: 'CDC & FIFO',
    difficulty: 'Intern',
    question: 'Почему нельзя синхронизировать многобитовую шину данных, просто поставив по 2-FF синхронизатору на каждый бит?',
    shortAnswer:
      'Из-за разной задержки трассировки и случайного разрешения метастабильности разные биты шины могут захватиться в разных тактах приёмника (data incoherency), породив несуществующее промежуточное значение. Для многобитовых данных используют Async FIFO, handshake (req/ack) или DMUX с синхронизированным стробом.',
    whatYadroExpects: 'Конкретный пример: переход `0111 -> 1000` может прочитаться как `1111` или `0000`.',
    trapWarning: 'Не говорите, что 2-FF «убирает метастабильность полностью» — он лишь экспоненциально снижает её вероятность (растит MTBF).',
  },
  {
    id: 'q_cdc_async_fifo_full',
    category: 'CDC & FIFO',
    difficulty: 'Junior',
    question: 'Как формируется флаг `full` в Async FIFO при сравнении указателей в коде Грея (разрядности N+1)?',
    shortAnswer:
      'Старшие два бита Gray-указателя записи должны быть инверсны старшим двум битам синхронизированного Gray-указателя чтения, а остальные младшие биты должны совпадать: `wgray_next == {~rq2_wptr[N:N-1], rq2_wptr[N-2:0]}`. Для `empty` достаточно простого равенства `rgray_next == wq2_rptr`.',
    whatYadroExpects: 'Понимание, почему инвертируются именно ДВА старших бита (а не один, как в бинарном коде — из-за отражения кода Грея) и почему глубина FIFO должна быть степенью двойки.',
    trapWarning: 'Классический срез на лайвкодинге: инвертируют только MSB как в двоичном коде, и `full` срабатывает неверно.',
  },
  {
    id: 'q_cdc_fast_to_slow',
    category: 'CDC & FIFO',
    difficulty: 'Junior',
    question: 'Как передать одиночный однотактовый импульс из быстрого домена в медленный?',
    shortAnswer:
      'Обычный 2-FF синхронизатор пропустит импульс, если он короче периода медленного клока. Нужно преобразовать импульс в toggle (переключение триггера в быстром домене), пропустить toggle через 2-FF в медленный домен и выделить фронт (`sync[2] ^ sync[1]`). Если импульсы могут идти часто — добавить обратный ack (closed-loop handshake).',
    whatYadroExpects: 'Схема Toggle-synchronizer + edge detector и оценка минимального интервала между импульсами.',
    trapWarning: 'Забывают про условие на частоту следования входных импульсов (back-to-back pulses потеряются без handshake).',
  },
  {
    id: 'q_cdc_comb_before_sync',
    category: 'CDC & FIFO',
    difficulty: 'Junior+',
    question: 'Почему перед входом 2-FF синхронизатора обязательно должен стоять триггер в домене-источнике (никакой комбинационной логики перед CDC)?',
    shortAnswer:
      'Комбинационная логика порождает глитчи (короткие паразитные всплески) при переключении входов. В синхронном домене глитчи не опасны, но на асинхронной границе глитч может попасть точно в окно setup/hold синхронизатора и вызвать ложное срабатывание или резкое падение MTBF.',
    whatYadroExpects: 'Чёткая формулировка правила: «CDC-сигнал всегда выходит напрямую с Q-выхода регистра передающего домена».',
    trapWarning: 'Даже простой `assign out = a & b` перед синхронизатором — грубое нарушение CDC lint (SpyGlass).',
  },
  {
    id: 'q_fsm_moore_mealy',
    category: 'FSM & Конвейеры',
    difficulty: 'Intern',
    question: 'В чём инженерная разница между автоматом Мура и Мили в контексте критического пути (таймингов) и задержки?',
    shortAnswer:
      'Выход Мура зависит только от состояния (чистый выход регистра или логика от регистра — нет комбинационного пути вход→выход, проще тайминги, но реакция на 1 такт позже). Выход Мили зависит и от входа (реакция в том же такте, меньше состояний, но появляется комбинационный путь вход→выход и риск комбинационных петель при каскадировании).',
    whatYadroExpects: 'Практический выбор: в высокочастотных блоках часто делают registered outputs (гибрид: next-output вычисляется комбинационно и защёлкивается регистром).',
    trapWarning: 'Не ограничивайтесь школьным определением — обязательно привяжите к критическому пути и latency.',
  },
  {
    id: 'q_pipe_skid_buffer',
    category: 'FSM & Конвейеры',
    difficulty: 'Junior+',
    question: 'Зачем нужен Skid Buffer (elastic buffer) на интерфейсе `valid / ready` и сколько регистров хранения он содержит?',
    shortAnswer:
      'Обычный регистр конвейера разрывает комбинационный путь `valid` и `data`, но `ready` всё равно летит комбинационно назад через все стадии, убивая частоту. Skid Buffer добавляет 1 запасной слот хранения (итого 2 слота на стадию), позволяя зарегистрировать и `ready` назад без потери пропускной способности (1 слово/такт).',
    whatYadroExpects: 'Понимание, что когда приёмник снял `ready`, буфер «проглатывает» ещё 1 слово в skid-регистр, пока источник видит уже снятый `ready_out` в следующем такте.',
    trapWarning: 'Часто путают с обычным 1-слотовым регистром (который даёт только 50% пропускной способности при регистрации `ready`).',
  },
  {
    id: 'q_pipe_rr_arbiter',
    category: 'FSM & Конвейеры',
    difficulty: 'Junior',
    question: 'Как реализовать Round-Robin арбитр на N входов без starvation и с минимальным критическим путём?',
    shortAnswer:
      'Классический аппаратный приём — два priority-арбитра (или один с маской): сначала маскируем запросы `masked_req = req & mask`, где `mask` открывает биты строго выше последнего `grant`. Если `masked_req != 0`, выбираем младший бит (`x & -x`), иначе берём младший бит из немаскированного `req`. После выдачи обновляем маску.',
    whatYadroExpects: 'Чистая запись выражения выделения младшей единицы `req & (~req + 1\'b1)` и обновление указателя только при реальном handshake.',
    trapWarning: 'Если сдвигать приоритет в каждом такте без проверки `|req`, арбитр становится непредсказуемым.',
  },
  {
    id: 'q_amba_axi_valid_ready',
    category: 'AMBA AXI / APB',
    difficulty: 'Junior',
    question: 'Какое главное правило зависимостей `VALID` и `READY` в протоколе AXI4 и что произойдёт при его нарушении?',
    shortAnswer:
      'Источник НЕ имеет права ждать `READY`, чтобы выставить `VALID` (и не может снять `VALID` или изменить данные до совершения handshake `VALID && READY`). Приёмник МОЖЕТ ждать `VALID`, чтобы поднять `READY`. Нарушение правила приводит к взаимной блокировке (deadlock), когда оба ждут друг друга.',
    whatYadroExpects: 'Знание правил для всех 5 каналов (AW, W, B, AR, R), особенно что `BVALID` не должен зависеть от `BREADY`, но зависит от прихода `AW` и последнего `WLAST`.',
    trapWarning: 'Забывают, что стабильность payload при `VALID && !READY` — любимая проверка в SVA на собеседованиях.',
  },
  {
    id: 'q_amba_axi_4kb',
    category: 'AMBA AXI / APB',
    difficulty: 'Junior+',
    question: 'Зачем в спецификации AXI4 существует ограничение: burst-транзакция не имеет права пересекать границу адреса 4 КБ?',
    shortAnswer:
      'Минимальный размер адресного окна (слайса) одного slave-устройства в интерконнекте AXI равен 4 КБ. Запрет пересечения 4 КБ гарантирует, что вся burst-транзакция попадёт ровно в один slave — интерконнекту не нужно декодировать адрес каждого beat внутри burst.',
    whatYadroExpects: 'Чёткое архитектурное объяснение, а не просто «так написано в спецификации ARM».',
    trapWarning: 'Интервьюер может попросить написать формулу проверки пересечения 4 КБ для заданных `addr`, `len`, `size`.',
  },
  {
    id: 'q_amba_apb_states',
    category: 'AMBA AXI / APB',
    difficulty: 'Intern',
    question: 'Опишите фазы транзакции шины APB (IDLE, SETUP, ACCESS) и роль сигналов `PSEL`, `PENABLE`, `PREADY`.',
    shortAnswer:
      'IDLE: `PSEL=0, PENABLE=0`. SETUP (1 такт): `PSEL=1, PENABLE=0`, выставляются `PADDR, PWRITE, PWDATA`. ACCESS: `PSEL=1, PENABLE=1` — транзакция завершается в такт, когда slave выставил `PREADY=1` (если `PREADY=0`, вставляются wait-states).',
    whatYadroExpects: 'Понимание, почему минимальная транзакция APB занимает 2 такта (нет конвейеризации адресов как в AXI/AHB) и зачем APB нужна для CSR-регистров.',
    trapWarning: 'Указывайте, что в фазе ACCESS все управляющие сигналы и `PWDATA` обязаны оставаться стабильными до `PREADY==1`.',
  },
  {
    id: 'q_sv_blocking_nonblocking',
    category: 'SystemVerilog & SVA',
    difficulty: 'Intern',
    question: 'Почему в `always_ff` используют non-blocking (`<=`), а в `always_comb` — blocking (`=`)?',
    shortAnswer:
      'В `always_ff` присваивание `<=` разделяет чтение правых частей (Active region) и запись в левые части (NBA region), исключая гонки (race conditions) между параллельными блоками регистров. В `always_comb` blocking `=` позволяет промежуточным сигналам мгновенно распространяться сверху вниз в одном проходе симуляции.',
    whatYadroExpects: 'Понимание event queue в SystemVerilog (Active vs NBA) и запрет смешивать `=` и `<=` для одной переменной.',
    trapWarning: 'Использование `=` в `always_ff` для цепочки регистров (shift register) превратит 3 триггера в 1 при симуляции!',
  },
  {
    id: 'q_sv_latch_inference',
    category: 'SystemVerilog & SVA',
    difficulty: 'Intern',
    question: 'Как случайно возникает нежелательная защёлка (latch) в `always_comb` и как от неё гарантированно защититься?',
    shortAnswer:
      'Защёлка возникает, если существует путь выполнения (`if` без `else`, `case` без `default`), в котором выходной переменной не присвоено значение — синтезатор вынужден «запомнить» старое значение. Защита: задавать default-присваивания всем выходам в самом начале блока `always_comb` + прогонять `verilator -Wall` и `yosys`.',
    whatYadroExpects: 'Привычка писать дефолтные значения в шапке `always_comb`, особенно для FSM (`next_state = state;`).',
    trapWarning: 'Директива `unique case` не заменяет `default`, если на входе может оказаться X или недопустимое состояние.',
  },
  {
    id: 'q_sv_sva_implication',
    category: 'SystemVerilog & SVA',
    difficulty: 'Junior',
    question: 'В чём разница между операторами импликации `|->` и `|=>` в SVA и как работает `disable iff`?',
    shortAnswer:
      'Overlapping `a |-> b` проверяет следствие `b` в ТОТ ЖЕ такт, когда выполнилось условие `a`. Non-overlapping `a |=> b` эквивалентно `a |-> ##1 b` и проверяет `b` на СЛЕДУЮЩЕМ такте. `disable iff (!rst_n)` асинхронно отключает проверку свойства на время сброса, предотвращая ложные провалы.',
    whatYadroExpects: 'Умение сходу написать SVA для AXI: `valid && !ready |=> $stable(valid) && $stable(data)`.',
    trapWarning: 'В `a |-> b` при ложном `a` свойство проходит vacuously (пустой успех) — важно проверять `cover property`, что `a` вообще случалось.',
  },
  {
    id: 'q_sv_coverage',
    category: 'SystemVerilog & SVA',
    difficulty: 'Junior',
    question: 'Почему 100% Line/Branch (Code) Coverage не гарантирует отсутствие багов в RTL?',
    shortAnswer:
      'Code coverage показывает лишь то, что написанные строчки кода выполнялись, но не знает про забытые требования спецификации, комбинации событий (cross-coverage, например, одновременный full + push + pop) и corner cases. Для этого нужно Functional Coverage (`covergroup` / `coverpoint` / `cross`) и ассерты.',
    whatYadroExpects: 'Понимание связки: Code Coverage ищет мёртвый код, Functional Coverage проверяет план верификации, Assertions ловят баги внутри.',
    trapWarning: 'Фраза «мы достигли 100% покрытия тестами, значит багов нет» — красный флаг для DV/RTL лида.',
  },
  {
    id: 'q_riscv_load_use',
    category: 'RISC-V & Embedded C',
    difficulty: 'Junior',
    question: 'Почему в классическом 5-ступенчатом конвейере RV32I forwarding не спасает от Load-Use hazard и что делает Hazard Unit?',
    shortAnswer:
      'Инструкция `LW` получает данные из памяти только в конце стадии MEM, а следующей инструкции они нужны уже в начале стадии EX (на такт раньше). Поэтому forwarding с EX/MEM невозможен: Hazard Unit вставляет 1-тактовый stall (замораживает PC и IF/ID, вставляет NOP-пузырёк в ID/EX), после чего данные форвардятся с MEM/WB.',
    whatYadroExpects: 'Умение нарисовать диаграмму тактов `IF ID EX MEM WB` для пары `lw x1, 0(x2)` → `add x3, x1, x4`.',
    trapWarning: 'Не путайте Load-Use с обычным ALU-ALU RAW hazard (который полностью закрывается forwarding без stall).',
  },
  {
    id: 'q_riscv_branch_flush',
    category: 'RISC-V & Embedded C',
    difficulty: 'Junior',
    question: 'Сколько тактов штрафа (branch penalty) при неверном предсказании перехода в 5-ступенчатом конвейере, если переход вычисляется на стадии EX?',
    shortAnswer:
      '2 такта штрафа: пока инструкция перехода дошла до EX и вычислила неверный прогноз, в стадии IF и ID уже успели загрузиться 2 неверные инструкции — их нужно сбросить (flush в NOP) и загрузить PC с целевого адреса перехода.',
    whatYadroExpects: 'Понимание компромисса: вычисление перехода в ID снижает штраф до 1 такта, но удлиняет критический путь ID и добавляет новые data hazards.',
    trapWarning: 'Обязательно уточняйте, на какой стадии вычисляется условие перехода — в зависимости от архитектуры штраф бывает 1, 2 или 3 такта.',
  },
  {
    id: 'q_c_volatile_mmio',
    category: 'RISC-V & Embedded C',
    difficulty: 'Intern',
    question: 'Зачем при работе с регистрами периферии (MMIO) в bare-metal C обязателен модификатор `volatile` и почему его недостаточно для многопоточности/кэша?',
    shortAnswer:
      '`volatile` запрещает компилятору кэшировать чтение/запись в регистре CPU или выкидывать цикл опроса (`while (!(UART_STAT & TX_READY));`), заставляя генерировать реальные инструкции load/store. Но `volatile` НЕ отменяет аппаратное переупорядочивание памяти (нужен `fence`) и НЕ обеспечивает атомарность (нужны `lr/sc` или `amo`).',
    whatYadroExpects: 'Разграничение оптимизаций компилятора (`volatile`) и аппаратной модели памяти CPU (`fence`, non-cacheable регионы).',
    trapWarning: 'Частая ошибка — думать, что `volatile` делает переменную потокобезопасной или отключает D-Cache.',
  },
  {
    id: 'q_c_endian_alignment',
    category: 'RISC-V & Embedded C',
    difficulty: 'Intern',
    question: 'Как проверить в C без библиотек, является ли число степенью двойки, и как выровнять адрес вверх до границы 64 байт?',
    shortAnswer:
      'Степень двойки: `(n != 0) && ((n & (n - 1)) == 0)`. Выравнивание вверх до 64 байт (степень двойки): `(addr + 63u) & ~63u` (или `(addr + (ALIGN - 1)) & ~(ALIGN - 1)`).',
    whatYadroExpects: 'Моментальная уверенная запись битовых идиом и внимание к крайнему случаю `n == 0` и беззнаковому типу `uint32_t`/`uintptr_t`.',
    trapWarning: 'Забывают проверку `n != 0` — для нуля `(0 & -1) == 0` даст ложное true.',
  },
  {
    id: 'q_asic_clock_gating',
    category: 'Тайминги & STA',
    difficulty: 'Junior+',
    question: 'Почему для Clock Gating нельзя просто поставить логический элемент `AND` (`assign gclk = clk & en`) и зачем нужна стандартная ячейка ICG?',
    shortAnswer:
      'Простой `AND` при переключении `en` в фазе `clk == 1` порождает глитчи и обрезанные (runt) импульсы на тактовой линии, ломая триггеры. Интегрированная ячейка ICG (Integrated Clock Gating) содержит прозрачную на `clk == 0` защёлку (latch) перед вентилем AND, фиксируя `en` на всё время высокой фазы клока.',
    whatYadroExpects: 'Схема ICG (negative-level latch + AND) и понимание, что до 40–60% динамической мощности чипа тратится в clock tree.',
    trapWarning: 'Интервьюеры любят спрашивать, почему в ICG именно защёлка, а не триггер (меньше площадь и проще тайминги enable).',
  },
  {
    id: 'q_sv_signed_arithmetic',
    category: 'SystemVerilog & SVA',
    difficulty: 'Junior',
    question: 'В чём подвох смешивания `signed` и `unsigned` операндов в одном выражении SystemVerilog?',
    shortAnswer:
      'Если в выражении хотя бы один операнд `unsigned` (включая обычную константу `1\'b1` или срез `a[7:0]`), ВСЁ выражение вычисляется как `unsigned` — отрицательные числа теряют знак (zero-extension вместо sign-extension)! Для корректной знаковой арифметики нужно явно приводить через `$signed(...)` или писать знаковые литералы `4\'sd1`.',
    whatYadroExpects: 'Знание этого бага наизусть — это один из самых частых реальных дефектов в DSP/CPU RTL.',
    trapWarning: 'Даже срез от знакового сигнала `sig_signed[3:0]` в Verilog/SV становится UNSIGNED!',
  },
];
