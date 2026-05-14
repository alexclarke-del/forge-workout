import { useState, useEffect, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

// ─── Storage helpers ────────────────────────────────────────────────────────
const STORAGE_KEY = "forge_workout_data";

const defaultData = () => ({
  plans: [],
  logs: [],
  streak: 0,
  longestStreak: 0,
  lastLogDate: null,

  // NEW SETTINGS (safe defaults)
  settings: {
    progression: {
      weightBump: 5,
    },
    exerciseDefaults: {
      progressionMode: "increase_weight",
      restTimeSeconds: 90,
      transitionTimeSeconds: 60,
    }
  }
});

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);

      return {
        ...defaultData(),
        ...parsed,
        settings: {
          ...defaultData().settings,
          ...(parsed.settings || {}),
          progression: {
            ...defaultData().settings.progression,
            ...(parsed.settings?.progression || {}),
          },
          exerciseDefaults: {
            ...defaultData().settings.exerciseDefaults,
            ...(parsed.settings?.exerciseDefaults || {}),
          },
        }
      };
    }
  } catch (_) {}

  return defaultData();
}

function saveData(d) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); } catch (_) {}
}

const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const uid = () => Math.random().toString(36).slice(2, 10);

// ─── Streak logic ───────────────────────────────────────────────────────────
function updateStreak(data, completed, dateStr) {
  const today = dateStr;
  const last = data.lastLogDate;
  let { streak, longestStreak } = data;

  if (completed) {
    if (!last) streak = 1;
    else {
      const daysBetween = Math.round((new Date(today) - new Date(last)) / 86400000);
      if (daysBetween === 1) streak += 1;
      else if (daysBetween > 1) streak = 1;
    }
    longestStreak = Math.max(streak, longestStreak);
    return { streak, longestStreak, lastLogDate: today };
  } else {
    return { streak: 0, longestStreak, lastLogDate: last };
  }
}

// ─── Progressive overload (UPDATED) ────────────────────────────────────────
function progressExercise(ex, settings) {
  const step = ex.repStep || 2;
  const bump = settings?.progression?.weightBump ?? 5;
  const mode = ex.progressionMode || "increase_weight";

  let newReps = ex.currentReps + step;
  let newWeight = ex.weight;
  let newSets = ex.sets || 3;

  if (newReps > ex.maxReps) {
    newReps = ex.minReps;

    if (mode === "increase_weight") {
      newWeight = Math.round((newWeight + bump) / 2.5) * 2.5;
    }

    if (mode === "add_set") {
      newSets = (ex.sets || 3) + 1;
    }
  }

  return {
    ...ex,
    currentReps: newReps,
    weight: newWeight,
    sets: newSets,
  };
}

// ─── Icons ──────────────────────────────────────────────────────────────────
const Icon = ({ d, size = 20, strokeWidth = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const Icons = {
  dumbbell: "M6.5 6.5h11M6.5 17.5h11M3 9l3-3 3 3M3 15l3 3 3-3M15 9l3-3 3 3M15 15l3 3 3-3",
  plus: "M12 5v14M5 12h14",
  check: "M20 6L9 17l-5-5",
  x: "M18 6L6 18M6 6l12 12",
  chart: "M3 3v18h18M7 16l4-4 4 4 4-8",
  fire: "M12 2c0 0-5 5-5 10a5 5 0 0010 0c0-5-5-10-5-10z",
  calendar: "M3 4h18v18H3zM16 2v4M8 2v4M3 10h18",
  download: "M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3",
  edit: "M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
  trophy: "M8 21h8M12 17v4M17 3H7l1 9a4 4 0 008 0l1-9z",
  arrow: "M5 12h14M12 5l7 7-7 7",
};

// ─── Colors ─────────────────────────────────────────────────────────────────
const C = {
  bg: "#0a0a0f",
  surface: "#12121a",
  card: "#1a1a26",
  border: "#2a2a3a",
  accent: "#e8ff47",
  text: "#f0f0f8",
  muted: "#6b6b85",
  danger: "#ff4757",
  success: "#2ecc71",
  purple: "#9b59b6",
};

// ─── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState(loadData);
  const [tab, setTab] = useState("today");

  const update = useCallback((updater) => {
    setData(prev => {
      const next = updater(prev);
      saveData(next);
      return next;
    });
  }, []);

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: "100vh" }}>
      <div style={{ padding: 20, maxWidth: 480, margin: "0 auto" }}>

        <div style={{ fontSize: 28, fontWeight: 700, color: C.accent }}>FORGE</div>

        <div style={{ marginTop: 10 }}>
          {tab === "today" && <TodayView data={data} update={update} />}
          {tab === "plans" && <PlansView data={data} update={update} />}
          {tab === "history" && <HistoryView data={data} />}
          {tab === "stats" && <StatsView data={data} update={update} />}
        </div>

      </div>
    </div>
  );
}

// ─── TODAY VIEW (UPDATED: free workout + timer) ─────────────────────────────
function TodayView({ data, update }) {
  const today = new Date().toISOString().slice(0, 10);

  const [activeSession, setActiveSession] = useState(null);
  const [sessionState, setSessionState] = useState({});
  const [timer, setTimer] = useState(null);

  const activePlan =
    activeSession === "__any__"
      ? {
          id: "__any__",
          name: "Free Workout",
          exercises: data.plans.flatMap(p => p.exercises),
        }
      : data.plans.find(p => p.id === activeSession);

  useEffect(() => {
    if (!timer) return;
    if (timer.seconds <= 0) return setTimer(null);

    const id = setTimeout(() => {
      setTimer(t => t ? { ...t, seconds: t.seconds - 1 } : null);
    }, 1000);

    return () => clearTimeout(id);
  }, [timer]);

  const startSession = (plan) => {
    const init = {};
    plan.exercises.forEach(ex => {
      init[ex.id] = {
        sets: Array.from({ length: ex.sets || 3 }, () => ({
          reps: ex.currentReps,
          weight: ex.weight,
          done: false
        }))
      };
    });
    setSessionState(init);
    setActiveSession(plan.id);
  };

  const toggleSetDone = (exId, idx) => {
    setSessionState(prev => {
      const sets = prev[exId].sets.map((s, i) =>
        i === idx ? { ...s, done: !s.done } : s
      );

      if (!prev[exId].sets[idx].done) {
        const ex = activePlan.exercises.find(e => e.id === exId);
        setTimer({
          seconds: ex?.restTimeSeconds ?? data.settings.exerciseDefaults.restTimeSeconds,
          label: "Rest"
        });
      }

      return { ...prev, [exId]: { sets } };
    });
  };

  const finish = (missed = false) => {
    const log = {
      id: uid(),
      planId: activePlan.id,
      planName: activePlan.name,
      date: today,
      exercises: activePlan.exercises.map(ex => ({
        exerciseId: ex.id,
        name: ex.name,
        sets: sessionState[ex.id]?.sets || [],
        completed: sessionState[ex.id]?.sets?.every(s => s.done)
      })),
      completed: !missed,
      missed
    };

    update(prev => {
      let updatedPlans = prev.plans;

      if (!missed) {
        updatedPlans = prev.plans.map(p => {
          if (p.id !== activePlan.id) return p;

          return {
            ...p,
            exercises: p.exercises.map(ex => {
              const s = sessionState[ex.id];
              const done = s?.sets?.every(x => x.done);
              if (!done) return ex;

              return progressExercise(
                { ...ex, currentReps: ex.currentReps, weight: ex.weight },
                prev.settings
              );
            })
          };
        });
      }

      return {
        ...prev,
        logs: [...prev.logs, log]
      };
    });

    setActiveSession(null);
    setSessionState({});
  };

  if (activePlan) {
    return (
      <div>
        {timer && (
          <div style={{ padding: 10, background: C.card, marginBottom: 10 }}>
            Rest: {timer.seconds}s
          </div>
        )}

        {activePlan.exercises.map(ex => (
          <div key={ex.id} style={{ marginBottom: 10 }}>
            <div>{ex.name}</div>
            {sessionState[ex.id]?.sets.map((s, i) => (
              <div key={i}>
                <input
                  type="number"
                  value={s.reps}
                  onChange={() => {}}
                />
                <button onClick={() => toggleSetDone(ex.id, i)}>
                  {s.done ? "Done" : "Mark"}
                </button>
              </div>
            ))}
          </div>
        ))}

        <button onClick={() => finish(false)}>Finish</button>
        <button onClick={() => finish(true)}>Miss</button>
      </div>
    );
  }

  return (
    <div>
      <button onClick={() => setActiveSession("__any__")}>
        + Free Workout
      </button>

      {data.plans.filter(p => p.dayOfWeek === DAYS[new Date().getDay()]).map(plan => (
        <div key={plan.id}>
          <div>{plan.name}</div>
          <button onClick={() => startSession(plan)}>Start</button>
        </div>
      ))}
    </div>
  );
}