-- Кілька користувачів. Усе наявне належить власнику ("me") — значення за замовчуванням, наявні рядки не міняються.

-- Користувачі з паролем у БД (власник входить за TRAINER_* з env і в цій таблиці не потрібен).
CREATE TABLE "app_user" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "app_user_username_key" ON "app_user"("username");

-- Дні занять (0 = Пн … 6 = Нд) через кому.
ALTER TABLE "user_profile" ADD COLUMN "trainingDays" TEXT NOT NULL DEFAULT '0,1,2,3,4';

-- Арсенал: унікальність назви — в межах користувача.
ALTER TABLE "equipment" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'me';
DROP INDEX "equipment_key_key";
CREATE UNIQUE INDEX "equipment_userId_key_key" ON "equipment"("userId", "key");

-- Плани: один активний на тиждень — в межах користувача.
ALTER TABLE "workout_plans" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'me';
DROP INDEX "workout_plans_one_active_per_week";
CREATE UNIQUE INDEX "workout_plans_one_active_per_week" ON "workout_plans"("userId", "weekStart") WHERE "status" = 'active';
DROP INDEX "workout_plans_weekStart_status_idx";
CREATE INDEX "workout_plans_userId_weekStart_status_idx" ON "workout_plans"("userId", "weekStart", "status");

-- Артем, 11 років. Логін «artem» (регістр не важливий) (пароль — лише scrypt-хеш).
INSERT INTO "app_user" ("id", "username", "passwordHash") VALUES (
    'artem',
    'artem',
    'scrypt$c07a8ed495b9df1269829086ec74d2e0$0a96b658f86b0855317f2f8ce8fdaa075259647525e933617cc78d7948f2b21e18b0b78852bf9f92c128ece0b136cffa0e1ed62c6ba391fa78ca8048e0b6353e'
);

-- Орієнтовні зріст і вага — поправте в «Профілі».
INSERT INTO "user_profile" ("id", "name", "sex", "age", "heightCm", "weightKg", "goal", "limitations", "level", "routine", "trainingDays", "updatedAt") VALUES (
    'artem',
    'Артем',
    'male',
    11,
    145,
    38,
    'Стати сильнішим і витривалішим, полюбити рух; правильна техніка й гарний настрій від занять',
    'Дитина 11 років: без максимальних ваг, без ривків і стрибків із навантаженням, без роботи до відмови; техніка важливіша за повтори',
    'beginner',
    '',
    '1,3,5',
    CURRENT_TIMESTAMP
);

-- Той самий домашній арсенал, що й у власника. Регульовану вагу обмежено 4 кг (змінюється в «Арсеналі»).
INSERT INTO "equipment" ("id", "userId", "name", "key", "detail", "category", "adjustable", "maxWeightKg", "weightKg", "active", "source", "updatedAt")
SELECT
    'artem_' || "id",
    'artem',
    "name",
    "key",
    "detail",
    "category",
    "adjustable",
    "maxWeightKg",
    CASE WHEN "adjustable" THEN LEAST(COALESCE("weightKg", "maxWeightKg", 4), 4) END,
    "active",
    "source",
    CURRENT_TIMESTAMP
FROM "equipment"
WHERE "userId" = 'me';
