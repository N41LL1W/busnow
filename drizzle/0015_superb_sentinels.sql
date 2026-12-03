CREATE TABLE "usage_daily" (
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"stop_id" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "usage_daily_day_kind_stop_id_pk" PRIMARY KEY("day","kind","stop_id")
);
