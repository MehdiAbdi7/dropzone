-- Les horaires d'un jour précis, quand ils diffèrent des horaires habituels.
CREATE TABLE "store_day_hours" (
    "date" DATE NOT NULL,
    "opening_time" TEXT NOT NULL,
    "closing_time" TEXT NOT NULL,

    CONSTRAINT "store_day_hours_pkey" PRIMARY KEY ("date")
);
