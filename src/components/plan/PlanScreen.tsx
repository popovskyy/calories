"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Dumbbell, Info, Sparkles, Zap } from "lucide-react";
import { addDays, defaultWeekStart, formatDayMonth, formatWeekRange, relativeDayLabel, weekdayFullName, WEEKDAY_LONG } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { dayStatus } from "@/lib/plan/format";
import { BLOCKS, BLOCK_LABEL, type ExerciseDTO } from "@/lib/types";
import { useToday } from "@/hooks/useToday";
import {
  useAdaptDay,
  useEquipment,
  useGeneratePlan,
  usePlan,
  useProfile,
  useToggleLog,
  useVideoEnabled,
} from "@/hooks/queries";
import { DayClosed } from "@/components/DayClosed";
import { HoldToCompleteButton } from "@/components/HoldToCompleteButton";
import { AdaptSheet } from "@/components/plan/AdaptSheet";
import { DayCard } from "@/components/plan/DayCard";
import { DaySelector } from "@/components/plan/DaySelector";
import { LightButton } from "@/components/LightButton";
import { ExerciseCard } from "@/components/plan/ExerciseCard";
import { GenerateSheet } from "@/components/plan/GenerateSheet";
import { GeneratingOverlay } from "@/components/plan/GeneratingOverlay";
import { VideoSheet } from "@/components/plan/VideoSheet";

export function PlanScreen() {
  const today = useToday();
  // До маунта дата невідома (SSR у UTC) — малюємо скелетон, щоб не було hydration mismatch
  if (!today) return <PlanSkeleton />;
  return <PlanContent today={today} />;
}

function PlanContent({ today }: { today: string }) {
  // Тиждень виводиться із «сьогодні» + зсув, який вибрав користувач (‹ ›). Раніше стартовий тиждень запам'ятовувався
  // раз і назавжди: після вихідних у фоні iOS-PWA лишалась на минулому тижні, хоча `today` уже оновився.
  const [weekOffset, setWeekOffset] = useState(0);
  const profile = useProfile();
  const trainingDays = useMemo(() => profile.data?.trainingDays ?? [0, 1, 2, 3, 4], [profile.data?.trainingDays]);
  const lastDay = trainingDays[trainingDays.length - 1];
  const weekStart = addDays(defaultWeekStart(today, lastDay), weekOffset * 7);
  const [picked, setPicked] = useState<{ week: string; day: number } | null>(null);
  const [adaptOpen, setAdaptOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [videoFor, setVideoFor] = useState<ExerciseDTO | null>(null);
  const videoEnabled = useVideoEnabled().data === true;

  const equipment = useEquipment();
  const planQ = usePlan(weekStart);
  const generate = useGeneratePlan(weekStart);
  const adapt = useAdaptDay(weekStart);
  const toggle = useToggleLog(weekStart);

  const plan = planQ.data ?? null;

  // Обраний день виводимо, а не зберігаємо в ефекті: найближчий день занять від сьогодні (у цьому тижні), інакше перший
  const defaultDay = useMemo(
    () => trainingDays.find((d) => addDays(weekStart, d) >= today) ?? trainingDays[0],
    [today, weekStart, trainingDays],
  );
  const selected = picked && picked.week === weekStart ? picked.day : defaultDay;
  const day = plan?.days.find((d) => d.weekday === selected) ?? null;
  const activeEquipmentCount = (equipment.data ?? []).filter((e) => e.active).length;

  const hasProgress = !!plan?.days.some((d) => d.completedExerciseIds.length > 0 || d.workoutCompletedAt);
  const dayFinished = day?.workoutCompletedAt != null;
  const done = new Set(day?.completedExerciseIds ?? []);

  // Салют лише коли користувач САМ завершив тренування (false → true для того ж дня),
  // а не при завантаженні вже завершеного дня чи перемиканні між днями.
  const [celebrate, setCelebrate] = useState<{ n: number; origin: { x: number; y: number; reach: number } | null }>({ n: 0, origin: null });
  const prevFinish = useRef<{ id: string; finished: boolean } | null>(null);
  const celebrateDayId = day?.id ?? null;
  useEffect(() => {
    const prev = prevFinish.current;
    if (prev && celebrateDayId && prev.id === celebrateDayId && !prev.finished && dayFinished) {
      // Хвиля виходить із кнопки завершення: беремо її центр відносно мобільного контейнера
      const bar = document.querySelector<HTMLElement>('.hold-btn[data-variant="bar"]');
      const frame = document.getElementById("app-frame");
      let origin: { x: number; y: number; reach: number } | null = null;
      if (bar && frame) {
        const b = bar.getBoundingClientRect();
        const f = frame.getBoundingClientRect();
        const x = b.left + b.width / 2 - f.left;
        const y = b.top + b.height / 2 - f.top;
        origin = { x, y, reach: Math.hypot(Math.max(x, f.width - x), Math.max(y, f.height - y)) };
      }
      setCelebrate((c) => ({ n: c.n + 1, origin }));
    }
    prevFinish.current = celebrateDayId ? { id: celebrateDayId, finished: dayFinished } : null;
  }, [celebrateDayId, dayFinished]);

  const shiftWeek = (delta: number) => {
    setWeekOffset((o) => o + delta);
    setPicked(null);
  };

  const log = (exerciseId: string | null, isDone: boolean) => {
    if (!day) return;
    toggle.mutate({ dayId: day.id, exerciseId, done: isDone });
  };

  const p = profile.data;
  // Заголовок веде з ДАТИ обраного дня («Сьогодні», «Завтра»…), а не зі статичних зросту/ваги
  const headerDate = day?.date ?? today;
  const headerEyebrow = [relativeDayLabel(headerDate, today), formatDayMonth(headerDate)].filter(Boolean).join(" · ");
  const nextId = day?.exercises.find((e) => !done.has(e.id))?.id ?? null;

  return (
    <section className="space-y-4">
      {/* Дата дня + адаптація; зріст/вага — компактним рядком (повні дані — у профілі) */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-volt" />
            <span className="text-base font-semibold text-gray-300">{headerEyebrow}</span>
          </div>
          <h1 className="font-display mt-0.5 text-3xl leading-tight font-semibold tracking-wide text-white">{weekdayFullName(headerDate)}</h1>
          <p className="mt-1 text-sm text-gray-300 tabular-nums">
            {p ? `${p.age} р. · ${p.heightCm} см · ${p.weightKg} кг` : <span className="inline-block h-3 w-32 rounded skeleton" />}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <LightButton />
          <button
            onClick={() => setAdaptOpen(true)}
            disabled={!day || dayFinished || adapt.isPending}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-surface-2 px-3.5 py-2 text-sm font-semibold text-gray-100 shadow-sm transition hover:border-volt/40 active:scale-95 disabled:opacity-40"
          >
            <Zap className="h-4 w-4 text-volt" strokeWidth={2.2} />
            Адаптувати
          </button>
        </div>
      </div>

      {/* Навігація по тижнях + новий тиждень */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center">
          <button aria-label="Попередній тиждень" onClick={() => shiftWeek(-1)} className="rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-white">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1 text-center text-sm font-semibold whitespace-nowrap text-gray-200 tabular-nums">
            {formatWeekRange(weekStart, lastDay)}
          </span>
          <button aria-label="Наступний тиждень" onClick={() => shiftWeek(1)} className="rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-white">
            <ChevronRight className="h-4 w-4" />
          </button>
          {plan?.summary && (
            <button
              aria-label="Логіка тижня від тренера"
              aria-expanded={summaryOpen}
              onClick={() => setSummaryOpen((v) => !v)}
              className={cn("rounded-lg p-2 transition-colors hover:bg-white/5", summaryOpen ? "text-volt" : "text-gray-400 hover:text-white")}
            >
              <Info className="h-4 w-4" />
            </button>
          )}
        </div>
        {plan && (
          <button
            onClick={() => setGenOpen(true)}
            disabled={generate.isPending}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-sm font-semibold whitespace-nowrap text-gray-300 transition hover:border-volt/40 hover:text-volt active:scale-95 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4 max-[399px]:hidden" />
            <span>Новий<span className="max-[339px]:hidden"> тиждень</span></span>
          </button>
        )}
      </div>

      {planQ.isPending ? (
        <PlanSkeleton inline />
      ) : planQ.isError ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-base text-red-200">
          Не вдалося завантажити план: {planQ.error.message}
          <button onClick={() => planQ.refetch()} className="mt-2 block font-semibold underline">
            Спробувати ще
          </button>
        </div>
      ) : !plan ? (
        <EmptyPlan
          weekLabel={formatWeekRange(weekStart, lastDay)}
          noEquipment={equipment.isSuccess && activeEquipmentCount === 0}
          onGenerate={() => setGenOpen(true)}
        />
      ) : (
        <>
          <div>
          <div className="accordion" data-open={summaryOpen}>
            <div>
              <p className="mb-4 rounded-2xl border border-white/[0.07] bg-surface p-3.5 text-sm leading-relaxed whitespace-pre-line text-gray-300">
                <span className="mb-1 block text-sm font-medium text-gray-300">Логіка тижня від тренера</span>
                {plan.summary}
              </p>
            </div>
          </div>

          <DaySelector days={plan.days} trainingDays={trainingDays} selected={selected} today={today} onSelect={(d) => setPicked({ week: weekStart, day: d })} />
          </div>

          {day && (
            <div key={`${weekStart}-${day.id}-${day.adaptedMode ?? ""}`} className="space-y-4">
              <DayCard day={day} />

              {adapt.isPending ? (
                <div className="space-y-3" aria-busy>
                  <div className="skeleton h-20 rounded-2xl" />
                  <div className="skeleton h-20 rounded-2xl" />
                  <div className="skeleton h-20 rounded-2xl" />
                </div>
              ) : (
                <>
                  {done.size === 0 && !dayFinished && (
                    <p className="flex items-center justify-end gap-1 px-1 text-xs text-gray-400">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-volt" />
                      Затисни кнопку на 1.5 с для фіксації
                    </p>
                  )}

                  {BLOCKS.map((block) => {
                    const items = day.exercises.filter((e) => e.block === block);
                    if (items.length === 0) return null;
                    return (
                      <div key={block} className="space-y-2.5">
                        <h3 className="px-1 text-base font-semibold text-gray-200">
                          {BLOCK_LABEL[block]}
                        </h3>
                        {items.map((ex) => (
                          <ExerciseCard
                            key={ex.id}
                            exercise={ex}
                            done={done.has(ex.id)}
                            isNext={ex.id === nextId}
                            onVideo={videoEnabled ? setVideoFor : undefined}
                            onComplete={() => log(ex.id, true)}
                            onUndo={() => log(ex.id, false)}
                          />
                        ))}
                      </div>
                    );
                  })}

                  <div className="pt-1">
                    <HoldToCompleteButton
                      variant="bar"
                      completed={dayFinished}
                      onComplete={() => log(null, true)}
                      onUndo={() => log(null, false)}
                      label="Затисни, щоб завершити тренування"
                      doneLabel="Тренування зараховано"
                    />
                    {dayFinished && (
                      <p className="mt-2 text-center text-xs text-gray-400">
                        {WEEKDAY_LONG[day.weekday]}: чудова робота! Торкнись кнопки, щоб скасувати.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      <VideoSheet exercise={videoFor} onClose={() => setVideoFor(null)} />
      <AdaptSheet
        open={adaptOpen}
        onOpenChange={setAdaptOpen}
        dayLabel={day ? WEEKDAY_LONG[day.weekday] : ""}
        onPick={(mode, note) => {
          setAdaptOpen(false);
          if (day) adapt.mutate({ dayId: day.id, mode, note });
        }}
      />
      <GenerateSheet
        open={genOpen}
        onOpenChange={setGenOpen}
        weekLabel={formatWeekRange(weekStart, lastDay)}
        hasPlan={!!plan}
        hasProgress={hasProgress}
        onGenerate={(note) => {
          setGenOpen(false);
          generate.mutate(note);
        }}
      />
      {celebrate.n > 0 && day && plan && (
        <DayClosed
          key={celebrate.n}
          focus={day.focus}
          doneCount={done.size}
          totalCount={day.exercises.length}
          kcal={day.caloriesEst}
          weekDays={trainingDays}
          weekFlags={trainingDays.map((i) => {
            const d = plan.days.find((x) => x.weekday === i);
            return !!d && dayStatus(d) === "done";
          })}
          closedIndex={day.weekday}
          origin={celebrate.origin}
        />
      )}
      {generate.isPending && <GeneratingOverlay title="Тренер складає план" />}
    </section>
  );
}

function EmptyPlan({ weekLabel, noEquipment, onGenerate }: { weekLabel: string; noEquipment: boolean; onGenerate: () => void }) {
  return (
    <div className="animate-day-enter rounded-2xl border border-dashed border-white/15 bg-surface p-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-surface-2 text-volt">
        <Dumbbell className="h-6 w-6" />
      </div>
      <h2 className="mt-3 text-xl font-bold text-white">Плану на {weekLabel} ще немає</h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-400">
        AI-тренер складе тиждень під твій профіль, арсенал та історію тренувань.
      </p>
      {noEquipment && (
        <p className="mt-3 rounded-xl border border-ember/30 bg-ember/10 p-2.5 text-sm leading-relaxed text-orange-200">
          Арсенал порожній — план буде лише з власною вагою.{" "}
          <Link href="/arsenal" className="font-semibold underline">
            Додати обладнання
          </Link>
        </p>
      )}
      <button
        onClick={onGenerate}
        className="mt-4 inline-flex items-center gap-2 rounded-2xl btn-primary px-5 py-3 text-base font-bold active:scale-95"
      >
        <Sparkles className="h-4 w-4" />
        Згенерувати тиждень
      </button>
    </div>
  );
}

function PlanSkeleton({ inline = false }: { inline?: boolean }) {
  return (
    <div className="space-y-4" aria-busy>
      {!inline && <div className="skeleton h-12 rounded-xl" />}
      <div className="skeleton h-12 rounded-2xl" />
      <div className="skeleton h-36 rounded-2xl" />
      <div className="skeleton h-20 rounded-2xl" />
      <div className="skeleton h-20 rounded-2xl" />
    </div>
  );
}
