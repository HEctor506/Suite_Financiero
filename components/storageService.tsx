
class StorageService {
  get<T>(key: string, fallback: T): T {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : fallback;
    } catch {
      return fallback;
    }
  }

  set<T>(key: string, value: T) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.error("Storage error:", err);
    }
  }

  remove(key: string) {
    localStorage.removeItem(key);
  }
}

export const storageService = new StorageService();
