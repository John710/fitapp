export const muscleGroups = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "quadriceps",
  "hamstrings",
  "glutes",
  "calves",
  "core",
  "full_body",
] as const;
export const exerciseEquipment = [
  "barbell",
  "dumbbell",
  "kettlebell",
  "machine",
  "cable",
  "bodyweight",
  "resistance_band",
  "other",
] as const;
export type MuscleGroup = (typeof muscleGroups)[number];
export type Equipment = (typeof exerciseEquipment)[number];
type CatalogueRow = readonly [slug: string, english: string, russian: string, equipment: Equipment];
interface CatalogueGroup {
  guidance: { en: string; ru: string };
  exercises: readonly CatalogueRow[];
}

export const strengthCatalogue: Record<MuscleGroup, CatalogueGroup> = {
  chest: {
    guidance: {
      en: "Controlled lowering and a steady press through a comfortable range.",
      ru: "Опускайте вес подконтрольно и жмите в комфортной амплитуде.",
    },
    exercises: [
      ["barbell-bench-press", "Barbell bench press", "Жим штанги лёжа", "barbell"],
      ["dumbbell-bench-press", "Dumbbell bench press", "Жим гантелей лёжа", "dumbbell"],
      [
        "incline-barbell-press",
        "Incline barbell press",
        "Жим штанги на наклонной скамье",
        "barbell",
      ],
      [
        "incline-dumbbell-press",
        "Incline dumbbell press",
        "Жим гантелей на наклонной скамье",
        "dumbbell",
      ],
      ["push-up", "Push-up", "Отжимание от пола", "bodyweight"],
      ["incline-push-up", "Incline push-up", "Отжимание от высокой опоры", "bodyweight"],
      ["machine-chest-press", "Machine chest press", "Жим на грудь в тренажёре", "machine"],
      ["dumbbell-fly", "Dumbbell fly", "Разведение гантелей лёжа", "dumbbell"],
      ["cable-crossover", "Cable crossover", "Сведение рук в кроссовере", "cable"],
      ["pec-deck", "Pec deck", "Сведение рук в тренажёре «бабочка»", "machine"],
    ],
  },
  back: {
    guidance: {
      en: "Move from the shoulders and elbows while keeping the torso steady.",
      ru: "Начинайте тягу плечами и локтями, держите корпус устойчиво.",
    },
    exercises: [
      ["barbell-row", "Barbell bent-over row", "Тяга штанги в наклоне", "barbell"],
      ["one-arm-dumbbell-row", "One-arm dumbbell row", "Тяга гантели одной рукой", "dumbbell"],
      [
        "chest-supported-row",
        "Chest-supported dumbbell row",
        "Тяга гантелей с опорой грудью",
        "dumbbell",
      ],
      ["lat-pulldown", "Lat pulldown", "Тяга верхнего блока", "cable"],
      [
        "neutral-grip-pulldown",
        "Neutral-grip pulldown",
        "Тяга верхнего блока нейтральным хватом",
        "cable",
      ],
      ["pull-up", "Pull-up", "Подтягивание прямым хватом", "bodyweight"],
      ["chin-up", "Chin-up", "Подтягивание обратным хватом", "bodyweight"],
      ["seated-cable-row", "Seated cable row", "Горизонтальная тяга блока", "cable"],
      [
        "straight-arm-pulldown",
        "Straight-arm pulldown",
        "Тяга верхнего блока прямыми руками",
        "cable",
      ],
      ["band-row", "Resistance band row", "Тяга эспандера к поясу", "resistance_band"],
    ],
  },
  shoulders: {
    guidance: {
      en: "Keep the rib cage steady and return the load slowly.",
      ru: "Не раскачивайте грудную клетку и плавно возвращайте вес.",
    },
    exercises: [
      ["standing-overhead-press", "Standing overhead press", "Жим штанги стоя", "barbell"],
      ["seated-dumbbell-press", "Seated dumbbell shoulder press", "Жим гантелей сидя", "dumbbell"],
      ["arnold-press", "Arnold press", "Жим Арнольда", "dumbbell"],
      ["machine-shoulder-press", "Machine shoulder press", "Жим на плечи в тренажёре", "machine"],
      [
        "dumbbell-lateral-raise",
        "Dumbbell lateral raise",
        "Подъём гантелей через стороны",
        "dumbbell",
      ],
      ["cable-lateral-raise", "Cable lateral raise", "Подъём руки через сторону на блоке", "cable"],
      ["dumbbell-front-raise", "Dumbbell front raise", "Подъём гантелей перед собой", "dumbbell"],
      ["reverse-fly", "Dumbbell reverse fly", "Разведение гантелей в наклоне", "dumbbell"],
      ["reverse-pec-deck", "Reverse pec deck", "Обратное разведение в тренажёре", "machine"],
      ["face-pull", "Face pull", "Тяга каната к лицу", "cable"],
    ],
  },
  biceps: {
    guidance: {
      en: "Keep your upper arm steady and avoid swinging your body.",
      ru: "Зафиксируйте плечо и выполняйте сгибание без раскачки.",
    },
    exercises: [
      ["barbell-curl", "Barbell curl", "Сгибание рук со штангой", "barbell"],
      ["ez-bar-curl", "EZ-bar curl", "Сгибание рук с EZ-грифом", "barbell"],
      [
        "alternating-dumbbell-curl",
        "Alternating dumbbell curl",
        "Попеременное сгибание рук с гантелями",
        "dumbbell",
      ],
      ["hammer-curl", "Hammer curl", "Сгибание рук «молот»", "dumbbell"],
      [
        "incline-dumbbell-curl",
        "Incline dumbbell curl",
        "Сгибание рук на наклонной скамье",
        "dumbbell",
      ],
      ["concentration-curl", "Concentration curl", "Концентрированное сгибание", "dumbbell"],
      ["cable-curl", "Cable curl", "Сгибание рук на нижнем блоке", "cable"],
      [
        "dumbbell-preacher-curl",
        "Dumbbell preacher curl",
        "Сгибание с гантелью на скамье Скотта",
        "dumbbell",
      ],
      [
        "machine-preacher-curl",
        "Machine preacher curl",
        "Сгибание рук на бицепс в тренажёре",
        "machine",
      ],
      ["band-curl", "Resistance band curl", "Сгибание рук с эспандером", "resistance_band"],
    ],
  },
  triceps: {
    guidance: {
      en: "Extend the elbow smoothly and control the return of the load.",
      ru: "Плавно разгибайте локоть и контролируйте возвращение веса.",
    },
    exercises: [
      ["close-grip-bench-press", "Close-grip bench press", "Жим лёжа узким хватом", "barbell"],
      ["rope-pushdown", "Rope pushdown", "Разгибание рук с канатом", "cable"],
      [
        "straight-bar-pushdown",
        "Straight-bar pushdown",
        "Разгибание рук с прямой рукоятью",
        "cable",
      ],
      [
        "overhead-cable-extension",
        "Overhead cable triceps extension",
        "Разгибание рук из-за головы на блоке",
        "cable",
      ],
      [
        "overhead-dumbbell-extension",
        "Overhead dumbbell triceps extension",
        "Разгибание рук с гантелью из-за головы",
        "dumbbell",
      ],
      [
        "dumbbell-kickback",
        "Dumbbell kickback",
        "Разгибание руки с гантелью в наклоне",
        "dumbbell",
      ],
      ["lying-triceps-extension", "Lying triceps extension", "Французский жим лёжа", "barbell"],
      ["diamond-push-up", "Diamond push-up", "Алмазное отжимание", "bodyweight"],
      ["parallel-bar-dip", "Parallel-bar dip", "Отжимание на брусьях", "bodyweight"],
      [
        "machine-triceps-extension",
        "Machine triceps extension",
        "Разгибание рук на трицепс в тренажёре",
        "machine",
      ],
    ],
  },
  forearms: {
    guidance: {
      en: "Use a firm grip and avoid letting the wrist drop suddenly.",
      ru: "Держите уверенный хват и возвращайте кисть без резкого провала.",
    },
    exercises: [
      ["dumbbell-wrist-curl", "Dumbbell wrist curl", "Сгибание кисти с гантелью", "dumbbell"],
      ["reverse-wrist-curl", "Reverse wrist curl", "Разгибание кисти с гантелью", "dumbbell"],
      ["barbell-wrist-curl", "Barbell wrist curl", "Сгибание кистей со штангой", "barbell"],
      [
        "reverse-barbell-curl",
        "Reverse barbell curl",
        "Сгибание рук со штангой обратным хватом",
        "barbell",
      ],
      [
        "dumbbell-pronation",
        "Dumbbell forearm pronation",
        "Пронация предплечья с гантелью",
        "dumbbell",
      ],
      [
        "dumbbell-supination",
        "Dumbbell forearm supination",
        "Супинация предплечья с гантелью",
        "dumbbell",
      ],
      ["dead-hang", "Dead hang", "Вис на перекладине", "bodyweight"],
      ["plate-pinch", "Plate pinch", "Удержание дисков пальцами", "other"],
      [
        "static-dumbbell-hold",
        "Static dumbbell hold",
        "Статическое удержание гантелей",
        "dumbbell",
      ],
      ["hand-gripper", "Hand gripper", "Сжатие кистевого эспандера", "other"],
    ],
  },
  quadriceps: {
    guidance: {
      en: "Plant the whole foot and follow the direction of your toes with your knees.",
      ru: "Опирайтесь на всю стопу и ведите колени в направлении носков.",
    },
    exercises: [
      ["barbell-back-squat", "Barbell back squat", "Приседание со штангой на спине", "barbell"],
      ["front-squat", "Barbell front squat", "Фронтальное приседание со штангой", "barbell"],
      ["goblet-squat", "Goblet squat", "Кубковое приседание", "dumbbell"],
      ["bodyweight-squat", "Bodyweight squat", "Приседание с весом тела", "bodyweight"],
      ["leg-press", "Leg press", "Жим ногами", "machine"],
      ["hack-squat", "Hack squat", "Гакк-приседание", "machine"],
      ["leg-extension", "Leg extension", "Разгибание ног в тренажёре", "machine"],
      ["dumbbell-lunge", "Dumbbell forward lunge", "Выпад вперёд с гантелями", "dumbbell"],
      ["dumbbell-split-squat", "Dumbbell split squat", "Сплит-приседание с гантелями", "dumbbell"],
      ["step-up", "Dumbbell step-up", "Заход на платформу с гантелями", "dumbbell"],
    ],
  },
  hamstrings: {
    guidance: {
      en: "Control the stretch and stop before you lose position.",
      ru: "Контролируйте растяжение и остановитесь, если теряете положение корпуса.",
    },
    exercises: [
      [
        "barbell-romanian-deadlift",
        "Barbell Romanian deadlift",
        "Румынская тяга со штангой",
        "barbell",
      ],
      [
        "dumbbell-romanian-deadlift",
        "Dumbbell Romanian deadlift",
        "Румынская тяга с гантелями",
        "dumbbell",
      ],
      [
        "single-leg-romanian-deadlift",
        "Single-leg Romanian deadlift",
        "Румынская тяга на одной ноге",
        "dumbbell",
      ],
      ["barbell-good-morning", "Barbell good morning", "Наклон со штангой на плечах", "barbell"],
      ["lying-leg-curl", "Lying leg curl", "Сгибание ног лёжа", "machine"],
      ["seated-leg-curl", "Seated leg curl", "Сгибание ног сидя", "machine"],
      ["standing-leg-curl", "Standing leg curl", "Сгибание ноги стоя", "machine"],
      ["nordic-curl", "Nordic hamstring curl", "Скандинавское сгибание ног", "bodyweight"],
      ["slider-leg-curl", "Slider leg curl", "Сгибание ног на слайдерах", "other"],
      ["band-leg-curl", "Band leg curl", "Сгибание ног с эспандером", "resistance_band"],
    ],
  },
  glutes: {
    guidance: {
      en: "Move through the hip while keeping your lower back in a stable position.",
      ru: "Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.",
    },
    exercises: [
      [
        "barbell-hip-thrust",
        "Barbell hip thrust",
        "Ягодичный мост со штангой и опорой на скамью",
        "barbell",
      ],
      ["glute-bridge", "Glute bridge", "Ягодичный мост", "bodyweight"],
      [
        "single-leg-glute-bridge",
        "Single-leg glute bridge",
        "Ягодичный мост на одной ноге",
        "bodyweight",
      ],
      ["cable-kickback", "Cable glute kickback", "Отведение ноги назад на блоке", "cable"],
      ["cable-pull-through", "Cable pull-through", "Тяга каната между ног", "cable"],
      ["hip-abduction", "Seated hip abduction", "Разведение ног в тренажёре", "machine"],
      ["band-lateral-walk", "Band lateral walk", "Боковые шаги с резинкой", "resistance_band"],
      ["dumbbell-reverse-lunge", "Dumbbell reverse lunge", "Выпад назад с гантелями", "dumbbell"],
      ["bulgarian-split-squat", "Bulgarian split squat", "Болгарское сплит-приседание", "dumbbell"],
      ["kettlebell-sumo-deadlift", "Kettlebell sumo deadlift", "Тяга гири сумо", "kettlebell"],
    ],
  },
  calves: {
    guidance: {
      en: "Rise through the forefoot without bouncing and lower under control.",
      ru: "Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.",
    },
    exercises: [
      ["standing-calf-raise", "Standing calf raise", "Подъём на носки стоя", "bodyweight"],
      [
        "single-leg-calf-raise",
        "Single-leg calf raise",
        "Подъём на носок одной ноги",
        "bodyweight",
      ],
      [
        "dumbbell-calf-raise",
        "Dumbbell standing calf raise",
        "Подъём на носки стоя с гантелями",
        "dumbbell",
      ],
      ["seated-calf-raise", "Seated calf raise", "Подъём на носки сидя", "machine"],
      [
        "leg-press-calf-raise",
        "Calf raise on leg press",
        "Подъём на носки в тренажёре для жима ногами",
        "machine",
      ],
      [
        "smith-calf-raise",
        "Smith machine calf raise",
        "Подъём на носки в тренажёре Смита",
        "machine",
      ],
      ["donkey-calf-raise", "Donkey calf raise", "Подъём на носки в наклоне", "machine"],
      ["band-calf-raise", "Banded calf raise", "Подъём на носки с эспандером", "resistance_band"],
      [
        "seated-dumbbell-calf-raise",
        "Seated dumbbell calf raise",
        "Подъём на носки сидя с гантелью",
        "dumbbell",
      ],
      [
        "bent-knee-calf-raise",
        "Bent-knee calf raise",
        "Подъём на носки с согнутыми коленями",
        "bodyweight",
      ],
    ],
  },
  core: {
    guidance: {
      en: "Brace gently and keep breathing through controlled repetitions.",
      ru: "Слегка напрягите корпус и продолжайте дышать во время повторений.",
    },
    exercises: [
      ["dead-bug", "Dead bug", "Упражнение «мёртвый жук»", "bodyweight"],
      ["bird-dog", "Bird dog", "Разноимённое разгибание рук и ног", "bodyweight"],
      ["reverse-crunch", "Reverse crunch", "Обратное скручивание", "bodyweight"],
      ["cable-crunch", "Cable crunch", "Скручивание на верхнем блоке", "cable"],
      ["hanging-knee-raise", "Hanging knee raise", "Подъём коленей в висе", "bodyweight"],
      ["hanging-leg-raise", "Hanging leg raise", "Подъём ног в висе", "bodyweight"],
      ["pallof-press", "Pallof press", "Жим Палофа", "cable"],
      ["cable-woodchop", "Cable woodchop", "Диагональная тяга блока", "cable"],
      ["ab-wheel-rollout", "Ab wheel rollout", "Выкат с гимнастическим роликом", "other"],
      ["bicycle-crunch", "Bicycle crunch", "Скручивание «велосипед»", "bodyweight"],
    ],
  },
  full_body: {
    guidance: {
      en: "Use a repeatable start position and control each repetition.",
      ru: "Начинайте из устойчивой позиции и контролируйте каждое повторение.",
    },
    exercises: [
      ["conventional-deadlift", "Conventional deadlift", "Классическая становая тяга", "barbell"],
      ["sumo-deadlift", "Barbell sumo deadlift", "Становая тяга сумо", "barbell"],
      ["trap-bar-deadlift", "Trap-bar deadlift", "Становая тяга с трэп-грифом", "barbell"],
      ["kettlebell-swing", "Kettlebell swing", "Мах гирей", "kettlebell"],
      ["dumbbell-thruster", "Dumbbell thruster", "Приседание с жимом гантелей", "dumbbell"],
      ["kettlebell-clean", "Kettlebell clean", "Подъём гири на грудь", "kettlebell"],
      ["dumbbell-clean", "Dumbbell clean", "Подъём гантели на грудь", "dumbbell"],
      ["renegade-row", "Renegade row", "Тяга гантели в упоре лёжа", "dumbbell"],
      ["burpee", "Burpee", "Бёрпи", "bodyweight"],
      ["mountain-climber", "Mountain climber", "Упражнение «скалолаз»", "bodyweight"],
    ],
  },
};
