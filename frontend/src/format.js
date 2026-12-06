export const money = (n) => (n == null ? "" : `$${Number(n).toFixed(2)}`);
export const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const dateTime = (iso) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
export const STATUSES = ["placed", "preparing", "ready"];
export const STATUS_LABEL = { placed: "Placed", preparing: "Preparing", ready: "Ready", completed: "Completed", canceled: "Canceled" };
