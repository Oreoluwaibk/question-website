export type RoomScope = "title" | "domain";

export type ChatRoomSummary = {
  scope: RoomScope;
  scopeKey: string;
  label: string;
};

export type ChatRoom = {
  id: string;
  scope: RoomScope;
  scope_key: string;
  label: string;
  created_at: string;
};

export type ChatMessage = {
  id: string;
  roomId: string;
  userId: string;
  author: string;
  body: string;
  createdAt: string;
};

export type SharedQuestion = {
  id: string;
  ownerId: string;
  owner: string;
  type: string;
  question: string;
  options: string[] | null;
  topic: string | null;
  domain: string | null;
};

export type MultiTestQuestion = {
  id: string;
  position: number;
  type: string;
  question: string;
  options: string[] | null;
  topic: string | null;
  domain: string | null;
};

export type MultiTestParticipant = {
  userId: string;
  name: string;
  status: "joined" | "finished";
  leftEarly: boolean;
  finishedAt: string | null;
  score: number | null;
  maxScore: number | null;
  accuracy: number | null;
};

export type MultiTestView = {
  id: string;
  status: "lobby" | "live" | "ended";
  canJoin: boolean;
  isParticipant: boolean;
  isHost?: boolean;
  message?: string;
  hostId?: string;
  hostName?: string;
  durationSeconds?: number;
  questionCount?: number;
  startedAt?: string | null;
  endsAt?: string | null;
  myStatus?: "joined" | "finished" | null;
  myAnswers?: Record<string, unknown>;
  myScore?: number | null;
  myMaxScore?: number | null;
  questions?: MultiTestQuestion[];
  participants?: MultiTestParticipant[];
};

export function formatRoomLabel(scope: RoomScope, label: string) {
  if (scope === "title") return label;
  return label
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatMessageTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
