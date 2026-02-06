import { storageService } from "./storageService";
//! CAMBIO - HECTOR: Modificado para que solo guarde la última actividad por tipo
type Activity = {
  action: string;
  timestamp: number;
};

type ActivityMap = {
  cashflow?: Activity;
  analysis?: Activity;
  report?: Activity;
};

const STORAGE_KEY = "inducom_recent_activity_status";

class ActivityService {
  private activities: ActivityMap = {};
  private listeners: (() => void)[] = [];

  constructor() {
    this.activities = storageService.get<ActivityMap>(STORAGE_KEY, {});
  }

  private save() {
    storageService.set(STORAGE_KEY, this.activities);
  }

  // 🔥 Sobrescribe la actividad, no crea nuevas
  updateActivity(type: keyof ActivityMap, actionText: string) {
    this.activities[type] = {
      action: actionText,
      timestamp: Date.now(),
    };
    this.save();
    this.notify();
  }

  // 👇 El widget sigue recibiendo un ARRAY como antes
  getActivities() {
    return Object.values(this.activities);
  }

  subscribe(listener: () => void) {
    this.listeners.push(listener);
  }

  unsubscribe(listener: () => void) {
    this.listeners = this.listeners.filter(l => l !== listener);
  }

  private notify() {
    this.listeners.forEach(l => l());
  }
}

export const activityService = new ActivityService();
