"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Empty, Loading, Notice, PageHeader } from "@/components/product-ui";
import { authErrorMessage, chatApi } from "@/lib/api";
import { formatRoomLabel, type ChatRoomSummary, type RoomScope } from "@/lib/chat";

function RoomList() {
  const router = useRouter();
  const params = useSearchParams();
  const [rooms, setRooms] = useState<ChatRoomSummary[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const scope = params.get("scope");
    const key = params.get("key");
    if ((scope === "title" || scope === "domain") && key) {
      setOpening(true);
      chatApi
        .open(scope, key)
        .then((room) => router.replace(`/rooms/${room.id}`))
        .catch((err) => {
          if (cancelled) return;
          setOpening(false);
          setLoading(false);
          setError(authErrorMessage(err));
        });
      return () => {
        cancelled = true;
      };
    }

    chatApi
      .rooms()
      .then((result) => {
        if (!cancelled) setRooms(result.rooms);
      })
      .catch((err) => {
        if (!cancelled) setError(authErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params, router]);

  async function open(room: ChatRoomSummary) {
    setOpening(true);
    setError("");
    try {
      const opened = await chatApi.open(room.scope, room.scopeKey);
      router.push(`/rooms/${opened.id}`);
    } catch (err) {
      setOpening(false);
      setError(authErrorMessage(err));
    }
  }

  const titles = rooms.filter((room) => room.scope === "title");
  const domains = rooms.filter((room) => room.scope === "domain");

  return (
    <div>
      <PageHeader
        title="Rooms"
        subtitle="Talk with people studying the same title or domain, then take a timed test together."
      />
      {error ? <Notice>{error}</Notice> : null}
      {loading || opening ? <Loading label={opening ? "Opening room..." : "Loading..."} /> : null}
      {loading || opening ? null : <RoomGroup title="Your titles" rooms={titles} onOpen={open} />}
      {loading || opening ? null : <RoomGroup title="Your domains" rooms={domains} onOpen={open} />}
      {!loading && !opening && rooms.length === 0 && !error ? (
        <Empty>Upload a material first. Rooms open for each title and domain you have.</Empty>
      ) : null}
    </div>
  );
}

function RoomGroup({
  title,
  rooms,
  onOpen,
}: {
  title: string;
  rooms: ChatRoomSummary[];
  onOpen: (room: ChatRoomSummary) => void;
}) {
  if (!rooms.length) return null;
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <div className="grid gap-2">
        {rooms.map((room) => (
          <button
            key={`${room.scope}:${room.scopeKey}`}
            type="button"
            onClick={() => onOpen(room)}
            className="rounded-2xl border border-line bg-card px-4 py-3 text-left"
          >
            <span className="font-semibold">{formatRoomLabel(room.scope as RoomScope, room.label)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<Loading label="Loading..." />}>
      <RoomList />
    </Suspense>
  );
}
