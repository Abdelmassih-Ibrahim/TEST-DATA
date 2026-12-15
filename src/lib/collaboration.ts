export interface CollaborationNotification {
  id: string;
  type: "assignment" | "failure" | "blocked" | "requirement" | "release";
  title: string;
  detail: string;
  read: boolean;
  createdAt: string;
}

const KEY = "dataforge:collaboration-notifications";

export function loadNotifications(): CollaborationNotification[] {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(KEY) ?? "[]",
    ) as CollaborationNotification[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendNotification(
  notification: Omit<CollaborationNotification, "id" | "createdAt" | "read">,
) {
  const next: CollaborationNotification = {
    ...notification,
    id: `notification_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    read: false,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(KEY, JSON.stringify([next, ...loadNotifications()].slice(0, 100)));
  return next;
}

export function markNotificationsRead() {
  window.localStorage.setItem(
    KEY,
    JSON.stringify(loadNotifications().map((item) => ({ ...item, read: true }))),
  );
}
