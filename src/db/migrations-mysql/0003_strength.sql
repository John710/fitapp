CREATE TABLE exercises (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer,
  slug varchar(80),
  name_en varchar(160) NOT NULL,
  name_ru varchar(160),
  muscle_group varchar(24) NOT NULL,
  secondary_muscles text,
  equipment varchar(24) NOT NULL,
  instructions_en text,
  instructions_ru text,
  is_archived boolean NOT NULL DEFAULT FALSE,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX exercises_user_idx ON exercises (user_id);
--> statement-breakpoint
CREATE UNIQUE INDEX exercises_slug_unique ON exercises (slug);
--> statement-breakpoint
CREATE TABLE workout_plans (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  name varchar(160) NOT NULL,
  description text,
  is_archived boolean NOT NULL DEFAULT FALSE,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX workout_plans_user_idx ON workout_plans (user_id);
--> statement-breakpoint
CREATE TABLE plan_days (
  id int AUTO_INCREMENT PRIMARY KEY,
  plan_id integer NOT NULL,
  position integer NOT NULL,
  name varchar(120) NOT NULL,
  weekday integer,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX plan_days_position_unique ON plan_days (plan_id, position);
--> statement-breakpoint
CREATE TABLE plan_exercises (
  id int AUTO_INCREMENT PRIMARY KEY,
  plan_day_id integer NOT NULL,
  exercise_id integer NOT NULL,
  position integer NOT NULL,
  target_sets integer NOT NULL,
  target_reps_min integer NOT NULL,
  target_reps_max integer NOT NULL,
  target_weight_kg decimal(6,2),
  increment_kg decimal(5,2) NOT NULL DEFAULT '2.50',
  progression varchar(10) NOT NULL,
  rest_seconds integer,
  FOREIGN KEY (plan_day_id) REFERENCES plan_days(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT
);
--> statement-breakpoint
CREATE UNIQUE INDEX plan_exercises_position_unique ON plan_exercises (plan_day_id, position);
--> statement-breakpoint
CREATE TABLE cycles (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  plan_id integer NOT NULL,
  name varchar(160) NOT NULL,
  start_date date NOT NULL,
  weeks integer NOT NULL,
  status varchar(10) NOT NULL,
  completed_at datetime,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_id) REFERENCES workout_plans(id) ON DELETE RESTRICT
);
--> statement-breakpoint
CREATE INDEX cycles_user_status_idx ON cycles (user_id, status);
--> statement-breakpoint
CREATE TABLE scheduled_workouts (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  cycle_id integer NOT NULL,
  plan_day_id integer,
  name varchar(120) NOT NULL,
  scheduled_on date NOT NULL,
  week_number integer NOT NULL,
  status varchar(10) NOT NULL,
  original_on date,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (cycle_id) REFERENCES cycles(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_day_id) REFERENCES plan_days(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX scheduled_user_day_idx ON scheduled_workouts (user_id, scheduled_on);
--> statement-breakpoint
CREATE INDEX scheduled_user_status_idx ON scheduled_workouts (user_id, status, scheduled_on);
--> statement-breakpoint
CREATE UNIQUE INDEX scheduled_cycle_day_unique ON scheduled_workouts (cycle_id, scheduled_on);
--> statement-breakpoint
CREATE TABLE workout_sessions (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  scheduled_workout_id integer,
  name varchar(160) NOT NULL,
  performed_on date NOT NULL,
  duration_min integer,
  note text,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (scheduled_workout_id) REFERENCES scheduled_workouts(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX workout_sessions_day_idx ON workout_sessions (user_id, performed_on);
--> statement-breakpoint
CREATE UNIQUE INDEX workout_sessions_schedule_unique ON workout_sessions (scheduled_workout_id);
--> statement-breakpoint
CREATE TABLE session_exercises (
  id int AUTO_INCREMENT PRIMARY KEY,
  session_id integer NOT NULL,
  exercise_id integer NOT NULL,
  position integer NOT NULL,
  note text,
  FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT
);
--> statement-breakpoint
CREATE UNIQUE INDEX session_exercises_position_unique ON session_exercises (session_id, position);
--> statement-breakpoint
CREATE TABLE session_sets (
  id int AUTO_INCREMENT PRIMARY KEY,
  session_exercise_id integer NOT NULL,
  set_index integer NOT NULL,
  weight_kg decimal(6,2),
  reps integer NOT NULL,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_exercise_id) REFERENCES session_exercises(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX session_sets_index_unique ON session_sets (session_exercise_id, set_index);
--> statement-breakpoint
CREATE TABLE personal_records (
  id int AUTO_INCREMENT PRIMARY KEY,
  user_id integer NOT NULL,
  exercise_id integer NOT NULL,
  kind varchar(16) NOT NULL,
  value decimal(10,2) NOT NULL,
  weight_kg decimal(6,2),
  reps integer,
  achieved_on date NOT NULL,
  session_id integer,
  created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX personal_records_user_exercise_idx ON personal_records (user_id, exercise_id, kind);
--> statement-breakpoint
INSERT INTO exercises (slug, name_en, name_ru, muscle_group, equipment, instructions_en, instructions_ru) VALUES
  ('barbell-bench-press', 'Barbell bench press', 'Жим штанги лёжа', 'chest', 'barbell', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('dumbbell-bench-press', 'Dumbbell bench press', 'Жим гантелей лёжа', 'chest', 'dumbbell', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('incline-barbell-press', 'Incline barbell press', 'Жим штанги на наклонной скамье', 'chest', 'barbell', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('incline-dumbbell-press', 'Incline dumbbell press', 'Жим гантелей на наклонной скамье', 'chest', 'dumbbell', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('push-up', 'Push-up', 'Отжимание от пола', 'chest', 'bodyweight', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('incline-push-up', 'Incline push-up', 'Отжимание от высокой опоры', 'chest', 'bodyweight', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('machine-chest-press', 'Machine chest press', 'Жим на грудь в тренажёре', 'chest', 'machine', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('dumbbell-fly', 'Dumbbell fly', 'Разведение гантелей лёжа', 'chest', 'dumbbell', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('cable-crossover', 'Cable crossover', 'Сведение рук в кроссовере', 'chest', 'cable', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('pec-deck', 'Pec deck', 'Сведение рук в тренажёре «бабочка»', 'chest', 'machine', 'Controlled lowering and a steady press through a comfortable range.', 'Опускайте вес подконтрольно и жмите в комфортной амплитуде.'),
  ('barbell-row', 'Barbell bent-over row', 'Тяга штанги в наклоне', 'back', 'barbell', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('one-arm-dumbbell-row', 'One-arm dumbbell row', 'Тяга гантели одной рукой', 'back', 'dumbbell', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('chest-supported-row', 'Chest-supported dumbbell row', 'Тяга гантелей с опорой грудью', 'back', 'dumbbell', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('lat-pulldown', 'Lat pulldown', 'Тяга верхнего блока', 'back', 'cable', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('neutral-grip-pulldown', 'Neutral-grip pulldown', 'Тяга верхнего блока нейтральным хватом', 'back', 'cable', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('pull-up', 'Pull-up', 'Подтягивание прямым хватом', 'back', 'bodyweight', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('chin-up', 'Chin-up', 'Подтягивание обратным хватом', 'back', 'bodyweight', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('seated-cable-row', 'Seated cable row', 'Горизонтальная тяга блока', 'back', 'cable', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('straight-arm-pulldown', 'Straight-arm pulldown', 'Тяга верхнего блока прямыми руками', 'back', 'cable', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('band-row', 'Resistance band row', 'Тяга эспандера к поясу', 'back', 'resistance_band', 'Move from the shoulders and elbows while keeping the torso steady.', 'Начинайте тягу плечами и локтями, держите корпус устойчиво.'),
  ('standing-overhead-press', 'Standing overhead press', 'Жим штанги стоя', 'shoulders', 'barbell', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('seated-dumbbell-press', 'Seated dumbbell shoulder press', 'Жим гантелей сидя', 'shoulders', 'dumbbell', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('arnold-press', 'Arnold press', 'Жим Арнольда', 'shoulders', 'dumbbell', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('machine-shoulder-press', 'Machine shoulder press', 'Жим на плечи в тренажёре', 'shoulders', 'machine', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('dumbbell-lateral-raise', 'Dumbbell lateral raise', 'Подъём гантелей через стороны', 'shoulders', 'dumbbell', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('cable-lateral-raise', 'Cable lateral raise', 'Подъём руки через сторону на блоке', 'shoulders', 'cable', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('dumbbell-front-raise', 'Dumbbell front raise', 'Подъём гантелей перед собой', 'shoulders', 'dumbbell', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('reverse-fly', 'Dumbbell reverse fly', 'Разведение гантелей в наклоне', 'shoulders', 'dumbbell', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('reverse-pec-deck', 'Reverse pec deck', 'Обратное разведение в тренажёре', 'shoulders', 'machine', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('face-pull', 'Face pull', 'Тяга каната к лицу', 'shoulders', 'cable', 'Keep the rib cage steady and return the load slowly.', 'Не раскачивайте грудную клетку и плавно возвращайте вес.'),
  ('barbell-curl', 'Barbell curl', 'Сгибание рук со штангой', 'biceps', 'barbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('ez-bar-curl', 'EZ-bar curl', 'Сгибание рук с EZ-грифом', 'biceps', 'barbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('alternating-dumbbell-curl', 'Alternating dumbbell curl', 'Попеременное сгибание рук с гантелями', 'biceps', 'dumbbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('hammer-curl', 'Hammer curl', 'Сгибание рук «молот»', 'biceps', 'dumbbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('incline-dumbbell-curl', 'Incline dumbbell curl', 'Сгибание рук на наклонной скамье', 'biceps', 'dumbbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('concentration-curl', 'Concentration curl', 'Концентрированное сгибание', 'biceps', 'dumbbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('cable-curl', 'Cable curl', 'Сгибание рук на нижнем блоке', 'biceps', 'cable', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('dumbbell-preacher-curl', 'Dumbbell preacher curl', 'Сгибание с гантелью на скамье Скотта', 'biceps', 'dumbbell', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('machine-preacher-curl', 'Machine preacher curl', 'Сгибание рук на бицепс в тренажёре', 'biceps', 'machine', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('band-curl', 'Resistance band curl', 'Сгибание рук с эспандером', 'biceps', 'resistance_band', 'Keep your upper arm steady and avoid swinging your body.', 'Зафиксируйте плечо и выполняйте сгибание без раскачки.'),
  ('close-grip-bench-press', 'Close-grip bench press', 'Жим лёжа узким хватом', 'triceps', 'barbell', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('rope-pushdown', 'Rope pushdown', 'Разгибание рук с канатом', 'triceps', 'cable', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('straight-bar-pushdown', 'Straight-bar pushdown', 'Разгибание рук с прямой рукоятью', 'triceps', 'cable', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('overhead-cable-extension', 'Overhead cable triceps extension', 'Разгибание рук из-за головы на блоке', 'triceps', 'cable', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('overhead-dumbbell-extension', 'Overhead dumbbell triceps extension', 'Разгибание рук с гантелью из-за головы', 'triceps', 'dumbbell', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('dumbbell-kickback', 'Dumbbell kickback', 'Разгибание руки с гантелью в наклоне', 'triceps', 'dumbbell', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('lying-triceps-extension', 'Lying triceps extension', 'Французский жим лёжа', 'triceps', 'barbell', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('diamond-push-up', 'Diamond push-up', 'Алмазное отжимание', 'triceps', 'bodyweight', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('parallel-bar-dip', 'Parallel-bar dip', 'Отжимание на брусьях', 'triceps', 'bodyweight', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('machine-triceps-extension', 'Machine triceps extension', 'Разгибание рук на трицепс в тренажёре', 'triceps', 'machine', 'Extend the elbow smoothly and control the return of the load.', 'Плавно разгибайте локоть и контролируйте возвращение веса.'),
  ('dumbbell-wrist-curl', 'Dumbbell wrist curl', 'Сгибание кисти с гантелью', 'forearms', 'dumbbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('reverse-wrist-curl', 'Reverse wrist curl', 'Разгибание кисти с гантелью', 'forearms', 'dumbbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('barbell-wrist-curl', 'Barbell wrist curl', 'Сгибание кистей со штангой', 'forearms', 'barbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('reverse-barbell-curl', 'Reverse barbell curl', 'Сгибание рук со штангой обратным хватом', 'forearms', 'barbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('dumbbell-pronation', 'Dumbbell forearm pronation', 'Пронация предплечья с гантелью', 'forearms', 'dumbbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('dumbbell-supination', 'Dumbbell forearm supination', 'Супинация предплечья с гантелью', 'forearms', 'dumbbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('dead-hang', 'Dead hang', 'Вис на перекладине', 'forearms', 'bodyweight', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('plate-pinch', 'Plate pinch', 'Удержание дисков пальцами', 'forearms', 'other', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('static-dumbbell-hold', 'Static dumbbell hold', 'Статическое удержание гантелей', 'forearms', 'dumbbell', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('hand-gripper', 'Hand gripper', 'Сжатие кистевого эспандера', 'forearms', 'other', 'Use a firm grip and avoid letting the wrist drop suddenly.', 'Держите уверенный хват и возвращайте кисть без резкого провала.'),
  ('barbell-back-squat', 'Barbell back squat', 'Приседание со штангой на спине', 'quadriceps', 'barbell', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('front-squat', 'Barbell front squat', 'Фронтальное приседание со штангой', 'quadriceps', 'barbell', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('goblet-squat', 'Goblet squat', 'Кубковое приседание', 'quadriceps', 'dumbbell', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('bodyweight-squat', 'Bodyweight squat', 'Приседание с весом тела', 'quadriceps', 'bodyweight', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('leg-press', 'Leg press', 'Жим ногами', 'quadriceps', 'machine', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('hack-squat', 'Hack squat', 'Гакк-приседание', 'quadriceps', 'machine', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('leg-extension', 'Leg extension', 'Разгибание ног в тренажёре', 'quadriceps', 'machine', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('dumbbell-lunge', 'Dumbbell forward lunge', 'Выпад вперёд с гантелями', 'quadriceps', 'dumbbell', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('dumbbell-split-squat', 'Dumbbell split squat', 'Сплит-приседание с гантелями', 'quadriceps', 'dumbbell', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('step-up', 'Dumbbell step-up', 'Заход на платформу с гантелями', 'quadriceps', 'dumbbell', 'Plant the whole foot and follow the direction of your toes with your knees.', 'Опирайтесь на всю стопу и ведите колени в направлении носков.'),
  ('barbell-romanian-deadlift', 'Barbell Romanian deadlift', 'Румынская тяга со штангой', 'hamstrings', 'barbell', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('dumbbell-romanian-deadlift', 'Dumbbell Romanian deadlift', 'Румынская тяга с гантелями', 'hamstrings', 'dumbbell', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('single-leg-romanian-deadlift', 'Single-leg Romanian deadlift', 'Румынская тяга на одной ноге', 'hamstrings', 'dumbbell', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('barbell-good-morning', 'Barbell good morning', 'Наклон со штангой на плечах', 'hamstrings', 'barbell', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('lying-leg-curl', 'Lying leg curl', 'Сгибание ног лёжа', 'hamstrings', 'machine', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('seated-leg-curl', 'Seated leg curl', 'Сгибание ног сидя', 'hamstrings', 'machine', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('standing-leg-curl', 'Standing leg curl', 'Сгибание ноги стоя', 'hamstrings', 'machine', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('nordic-curl', 'Nordic hamstring curl', 'Скандинавское сгибание ног', 'hamstrings', 'bodyweight', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('slider-leg-curl', 'Slider leg curl', 'Сгибание ног на слайдерах', 'hamstrings', 'other', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('band-leg-curl', 'Band leg curl', 'Сгибание ног с эспандером', 'hamstrings', 'resistance_band', 'Control the stretch and stop before you lose position.', 'Контролируйте растяжение и остановитесь, если теряете положение корпуса.'),
  ('barbell-hip-thrust', 'Barbell hip thrust', 'Ягодичный мост со штангой и опорой на скамью', 'glutes', 'barbell', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('glute-bridge', 'Glute bridge', 'Ягодичный мост', 'glutes', 'bodyweight', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('single-leg-glute-bridge', 'Single-leg glute bridge', 'Ягодичный мост на одной ноге', 'glutes', 'bodyweight', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('cable-kickback', 'Cable glute kickback', 'Отведение ноги назад на блоке', 'glutes', 'cable', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('cable-pull-through', 'Cable pull-through', 'Тяга каната между ног', 'glutes', 'cable', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('hip-abduction', 'Seated hip abduction', 'Разведение ног в тренажёре', 'glutes', 'machine', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('band-lateral-walk', 'Band lateral walk', 'Боковые шаги с резинкой', 'glutes', 'resistance_band', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('dumbbell-reverse-lunge', 'Dumbbell reverse lunge', 'Выпад назад с гантелями', 'glutes', 'dumbbell', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('bulgarian-split-squat', 'Bulgarian split squat', 'Болгарское сплит-приседание', 'glutes', 'dumbbell', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('kettlebell-sumo-deadlift', 'Kettlebell sumo deadlift', 'Тяга гири сумо', 'glutes', 'kettlebell', 'Move through the hip while keeping your lower back in a stable position.', 'Двигайтесь в тазобедренном суставе, сохраняя устойчивое положение поясницы.'),
  ('standing-calf-raise', 'Standing calf raise', 'Подъём на носки стоя', 'calves', 'bodyweight', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('single-leg-calf-raise', 'Single-leg calf raise', 'Подъём на носок одной ноги', 'calves', 'bodyweight', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('dumbbell-calf-raise', 'Dumbbell standing calf raise', 'Подъём на носки стоя с гантелями', 'calves', 'dumbbell', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('seated-calf-raise', 'Seated calf raise', 'Подъём на носки сидя', 'calves', 'machine', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('leg-press-calf-raise', 'Calf raise on leg press', 'Подъём на носки в тренажёре для жима ногами', 'calves', 'machine', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('smith-calf-raise', 'Smith machine calf raise', 'Подъём на носки в тренажёре Смита', 'calves', 'machine', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('donkey-calf-raise', 'Donkey calf raise', 'Подъём на носки в наклоне', 'calves', 'machine', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('band-calf-raise', 'Banded calf raise', 'Подъём на носки с эспандером', 'calves', 'resistance_band', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('seated-dumbbell-calf-raise', 'Seated dumbbell calf raise', 'Подъём на носки сидя с гантелью', 'calves', 'dumbbell', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('bent-knee-calf-raise', 'Bent-knee calf raise', 'Подъём на носки с согнутыми коленями', 'calves', 'bodyweight', 'Rise through the forefoot without bouncing and lower under control.', 'Поднимайтесь на носки без пружины и опускайте пятку подконтрольно.'),
  ('dead-bug', 'Dead bug', 'Упражнение «мёртвый жук»', 'core', 'bodyweight', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('bird-dog', 'Bird dog', 'Разноимённое разгибание рук и ног', 'core', 'bodyweight', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('reverse-crunch', 'Reverse crunch', 'Обратное скручивание', 'core', 'bodyweight', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('cable-crunch', 'Cable crunch', 'Скручивание на верхнем блоке', 'core', 'cable', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('hanging-knee-raise', 'Hanging knee raise', 'Подъём коленей в висе', 'core', 'bodyweight', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('hanging-leg-raise', 'Hanging leg raise', 'Подъём ног в висе', 'core', 'bodyweight', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('pallof-press', 'Pallof press', 'Жим Палофа', 'core', 'cable', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('cable-woodchop', 'Cable woodchop', 'Диагональная тяга блока', 'core', 'cable', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('ab-wheel-rollout', 'Ab wheel rollout', 'Выкат с гимнастическим роликом', 'core', 'other', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('bicycle-crunch', 'Bicycle crunch', 'Скручивание «велосипед»', 'core', 'bodyweight', 'Brace gently and keep breathing through controlled repetitions.', 'Слегка напрягите корпус и продолжайте дышать во время повторений.'),
  ('conventional-deadlift', 'Conventional deadlift', 'Классическая становая тяга', 'full_body', 'barbell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('sumo-deadlift', 'Barbell sumo deadlift', 'Становая тяга сумо', 'full_body', 'barbell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('trap-bar-deadlift', 'Trap-bar deadlift', 'Становая тяга с трэп-грифом', 'full_body', 'barbell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('kettlebell-swing', 'Kettlebell swing', 'Мах гирей', 'full_body', 'kettlebell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('dumbbell-thruster', 'Dumbbell thruster', 'Приседание с жимом гантелей', 'full_body', 'dumbbell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('kettlebell-clean', 'Kettlebell clean', 'Подъём гири на грудь', 'full_body', 'kettlebell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('dumbbell-clean', 'Dumbbell clean', 'Подъём гантели на грудь', 'full_body', 'dumbbell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('renegade-row', 'Renegade row', 'Тяга гантели в упоре лёжа', 'full_body', 'dumbbell', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('burpee', 'Burpee', 'Бёрпи', 'full_body', 'bodyweight', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.'),
  ('mountain-climber', 'Mountain climber', 'Упражнение «скалолаз»', 'full_body', 'bodyweight', 'Use a repeatable start position and control each repetition.', 'Начинайте из устойчивой позиции и контролируйте каждое повторение.');
--> statement-breakpoint
ALTER TABLE goals ADD COLUMN exercise_id integer, ADD FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE SET NULL;
