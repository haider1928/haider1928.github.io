export const STAGE_ICONS = [
  "discovery", "design", "build", "content", "payment", "security", "test", "launch", "database", "ai",
] as const;

export type Task = { title: string; done: boolean };
export type Stage = { title: string; icon: string; note: string; tasks: Task[] };
export type Timeline = { stages: Stage[] };

export type ClientProject = {
  id: string;
  client_email: string;
  title: string;
  summary: string;
  thumbnail_url: string | null;
  demo_url: string | null;
  status: "planning" | "in_progress" | "completed";
  progress: number;
  timeline: Timeline;
  show_public: boolean;
};

export type ShowcaseItem = Pick<
  ClientProject,
  "id" | "title" | "summary" | "thumbnail_url" | "demo_url" | "status" | "progress"
>;

export type Order = {
  id: string;
  created_at: string;
  email: string;
  service_name: string;
  note: string;
  status: "new" | "accepted" | "paid" | "cancelled";
};

export function percent(tasks: Task[]) {
  return tasks.length ? Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100) : 0;
}

export const statusFor = (progress: number): ClientProject["status"] =>
  progress >= 100 ? "completed" : progress > 0 ? "in_progress" : "planning";

export const overall = (t: Timeline) => percent(t.stages.flatMap((s) => s.tasks));
