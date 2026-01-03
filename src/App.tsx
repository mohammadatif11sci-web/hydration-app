import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "./firebase";
import Auth from "./Auth";
import { Bell, Droplet } from "lucide-react";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
} from "firebase/firestore";

/* ---------- CONSTANTS ---------- */
const DEFAULT_GOAL = 2000;
const DEFAULT_REMINDER_INTERVAL = 120;

/* ---------- DATE HELPERS ---------- */
const todayKey = () => new Date().toISOString().split("T")[0];

const isNewDay = () => {
  const today = todayKey();
  const lastDay = localStorage.getItem("last-active-day");
  if (lastDay !== today) {
    localStorage.setItem("last-active-day", today);
    return true;
  }
  return false;
};

export default function App() {
  /* ---------- AUTH ---------- */
  const [user, setUser] = useState<any>(undefined);

  /* ---------- HYDRATION ---------- */
  const [amount, setAmount] = useState(0);
  const [goal, setGoal] = useState(DEFAULT_GOAL);

  /* ---------- SETTINGS ---------- */
  const [reminderInterval, setReminderInterval] = useState(
    DEFAULT_REMINDER_INTERVAL
  );

  /* ---------- STREAK ---------- */
  const [dayStreak, setDayStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  /* ---------- HISTORY ---------- */
  const [history, setHistory] = useState<
    { date: string; amount: number; goal: number }[]
  >([]);

  const percent = Math.min(Math.round((amount / goal) * 100), 100);

  /* ---------- AUTH LISTENER ---------- */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return unsub;
  }, []);

  /* ---------- NOTIFICATION PERMISSION ---------- */
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      LocalNotifications.requestPermissions();
    }
  }, []);

  /* ---------- LOAD SETTINGS ---------- */
  useEffect(() => {
    if (!user) return;

    const loadSettings = async () => {
      const ref = doc(db, "users", user.uid, "settings", "preferences");
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data = snap.data();
        setGoal(data.goal || DEFAULT_GOAL);
        setReminderInterval(
          data.reminderInterval || DEFAULT_REMINDER_INTERVAL
        );
      } else {
        await setDoc(ref, {
          goal: DEFAULT_GOAL,
          reminderInterval: DEFAULT_REMINDER_INTERVAL,
        });
      }
    };

    loadSettings();
  }, [user]);

  /* ---------- REMINDERS ---------- */
  useEffect(() => {
    if (!user || !Capacitor.isNativePlatform()) return;

    const scheduleReminders = async () => {
      await LocalNotifications.cancel({ notifications: [] });
      const now = new Date();
      const notifications = [];

      for (let i = 1; i <= 8; i++) {
        notifications.push({
          id: i,
          title: "💧 Time to drink water",
          body: "Stay hydrated! Take a sip now.",
          schedule: {
            at: new Date(
              now.getTime() + i * reminderInterval * 60 * 1000
            ),
          },
        });
      }

      await LocalNotifications.schedule({ notifications });
    };

    scheduleReminders();
  }, [user, reminderInterval]);

  /* ---------- LOAD HYDRATION ---------- */
  useEffect(() => {
    if (!user) return;

    const loadHydration = async () => {
      const today = todayKey();
      const reset = isNewDay();
      const ref = doc(db, "users", user.uid, "hydration", today);

      if (reset) {
        setAmount(0);
        await setDoc(ref, {
          amount: 0,
          goal,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setAmount(data.amount || 0);
        setGoal(data.goal || DEFAULT_GOAL);
      } else {
        await setDoc(ref, {
          amount: 0,
          goal: DEFAULT_GOAL,
          updatedAt: serverTimestamp(),
        });
      }
    };

    loadHydration();
  }, [user]);

  /* ---------- LOAD STREAK ---------- */
  useEffect(() => {
    if (!user) return;

    const loadStreak = async () => {
      const ref = doc(db, "users", user.uid, "stats", "streak");
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data = snap.data();
        setDayStreak(data.current || 0);
        setBestStreak(data.best || 0);
      } else {
        await setDoc(ref, {
          current: 0,
          best: 0,
          lastCompleted: null,
        });
      }
    };

    loadStreak();
  }, [user]);

  /* ---------- LOAD HISTORY ---------- */
  useEffect(() => {
    if (!user) return;

    const loadHistory = async () => {
      const ref = collection(db, "users", user.uid, "hydration");
      const q = query(ref, orderBy("__name__", "desc"), limit(14));
      const snap = await getDocs(q);

      const items: any[] = [];
      snap.forEach((doc) => {
        const data = doc.data();
        items.push({
          date: doc.id,
          amount: data.amount || 0,
          goal: data.goal || DEFAULT_GOAL,
        });
      });

      setHistory(items);
    };

    loadHistory();
  }, [user]);

  /* ---------- ADD WATER ---------- */
  const addWater = async (ml: number) => {
    if (!user) return;

    const newAmount = Math.min(amount + ml, goal);
    setAmount(newAmount);

    const today = todayKey();
    await setDoc(
      doc(db, "users", user.uid, "hydration", today),
      { amount: newAmount, goal, updatedAt: serverTimestamp() },
      { merge: true }
    );
  };

  /* ---------- SAVE SETTINGS ---------- */
  const saveSettings = async () => {
    if (!user) return;

    await setDoc(
      doc(db, "users", user.uid, "settings", "preferences"),
      { goal, reminderInterval },
      { merge: true }
    );

    alert("Settings saved ✅");
  };

  /* ---------- LOGOUT ---------- */
  const logout = async () => {
    if (Capacitor.isNativePlatform()) {
      await LocalNotifications.cancel({ notifications: [] });
    }
    await signOut(auth);
  };

  /* ---------- GUARDS ---------- */
  if (user === undefined) return <div style={centerScreen}>Loading...</div>;
  if (user === null) return <Auth />;

  /* ---------- UI ---------- */
  return (
    <div style={appContainer}>
      <div style={card}>
        <header style={header}>
          <div style={{ display: "flex", gap: 10 }}>
            <div style={logo}>
              <Droplet size={20} color="#2563eb" />
            </div>
            <div>
              <h1 style={{ margin: 0 }}>Hydration</h1>
              <p style={{ fontSize: 12, color: "#6b7280" }}>
                Stay healthy & hydrated
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <Bell />
            <button onClick={logout} style={logoutBtn}>
              Logout
            </button>
          </div>
        </header>

        {/* PROGRESS */}
        <section style={section}>
          <div style={progressCard}>
            <div style={progressCircle}>
              <svg width="180" height="180">
                <circle cx="90" cy="90" r="75" stroke="#e5e7eb" strokeWidth="12" fill="none" />
                <circle
                  cx="90"
                  cy="90"
                  r="75"
                  stroke="#2563eb"
                  strokeWidth="12"
                  fill="none"
                  strokeDasharray={2 * Math.PI * 75}
                  strokeDashoffset={2 * Math.PI * 75 * (1 - percent / 100)}
                  strokeLinecap="round"
                  transform="rotate(-90 90 90)"
                />
              </svg>
              <div style={progressText}>
                <h1>{amount}</h1>
                <p>/ {goal} ml</p>
                <strong>{percent}%</strong>
              </div>
            </div>
          </div>
        </section>

        {/* STREAK */}
        <section style={section}>
          <div style={sectionCard}>
            <div style={{ display: "flex", justifyContent: "space-around" }}>
              <div>
                <h2>{dayStreak}</h2>
                <p>Day Streak</p>
              </div>
              <div>
                <h2>{bestStreak}</h2>
                <p>Best Streak</p>
              </div>
            </div>
          </div>
        </section>

        {/* HISTORY */}
        <section style={section}>
          <div style={sectionCard}>
            <h3 style={{ marginTop: 0 }}>History</h3>
            {history.map((h) => (
              <div key={h.date} style={historyRow}>
                <span>{h.date}</span>
                <span>{h.amount} / {h.goal} ml</span>
              </div>
            ))}
          </div>
        </section>

        {/* SETTINGS */}
        <section style={section}>
          <div style={sectionCard}>
            <h3 style={{ marginTop: 0 }}>Settings</h3>

            <input
              type="number"
              value={goal}
              onChange={(e) => setGoal(Number(e.target.value))}
              style={inputStyle}
            />

            <select
              value={reminderInterval}
              onChange={(e) => setReminderInterval(Number(e.target.value))}
              style={inputStyle}
            >
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every 1 hour</option>
              <option value={120}>Every 2 hours</option>
            </select>

            <button onClick={saveSettings} style={primaryBtn}>
              Save Settings
            </button>
          </div>
        </section>

        {/* QUICK ADD */}
        <section style={section}>
          <div style={quickGrid}>
            {[100, 150, 200, 250].map((v) => (
              <button
                key={v}
                onClick={() => addWater(v)}
                style={{ ...primaryBtn, width: "48%" }}
              >
                +{v} ml
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------- STYLES ---------- */

const centerScreen = { height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" };

const appContainer = { maxWidth: 420, margin: "0 auto", padding: 12, background: "#f9fafb", minHeight: "100vh" };

const card = { background: "#fff", borderRadius: 20, boxShadow: "0 10px 25px rgba(0,0,0,0.05)" };

const header = { display: "flex", justifyContent: "space-between", padding: 16 };

const logo = { width: 36, height: 36, background: "#dbeafe", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" };

const logoutBtn = { background: "#fee2e2", color: "#b91c1c", border: "none", padding: "8px 12px", borderRadius: 10, fontWeight: 600 };

const section = { padding: 16 };

const sectionCard = { background: "#fff", borderRadius: 16, padding: 16, boxShadow: "0 4px 12px rgba(0,0,0,0.06)" };

const progressCard = { padding: 20 };
const progressCircle = { position: "relative" as const, display: "flex", justifyContent: "center" };
const progressText = { position: "absolute" as const, top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" as const };

const primaryBtn = { padding: 14, borderRadius: 14, background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "#fff", border: "none", fontWeight: 600 };

const quickGrid = { display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between" };

const inputStyle = { width: "100%", padding: 10, marginTop: 10, borderRadius: 8, border: "1px solid #ccc" };

const historyRow = { display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #e5e7eb" };
