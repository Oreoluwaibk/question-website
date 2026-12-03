"use client";

import { FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button, Loading, Notice, TextArea } from "@/components/product-ui";
import { authErrorMessage, chatApi } from "@/lib/api";
import {
  formatClock,
  formatMessageTime,
  formatRoomLabel,
  type ChatMessage,
  type ChatRoom,
  type MultiTestView,
  type SharedQuestion,
} from "@/lib/chat";

const DURATIONS = [10, 15, 30];
const COUNTS = [5, 10, 20];

export function ChatRoomPanel({ roomId }: { roomId: string }) {
  const { user } = useAuth();
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [shared, setShared] = useState<SharedQuestion[]>([]);
  const [shareQuestions, setShareQuestions] = useState(false);
  const [test, setTest] = useState<MultiTestView | null>(null);
  const [draft, setDraft] = useState("");
  const [duration, setDuration] = useState(10);
  const [count, setCount] = useState(10);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showShared, setShowShared] = useState(false);
  const [now, setNow] = useState(Date.now());
  const keyboardOverlap = useKeyboardOverlap();

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let stop = false;

    async function load() {
      try {
        const [nextRoom, nextShare, nextShared, nextMessages, nextTest] = await Promise.all([
          chatApi.room(roomId),
          chatApi.share(roomId),
          chatApi.sharedQuestions(roomId),
          chatApi.messages(roomId),
          chatApi.multiTest(roomId),
        ]);
        if (stop) return;
        setRoom(nextRoom);
        setShareQuestions(nextShare.shareQuestions);
        setShared(nextShared.questions);
        setMessages(nextMessages.messages);
        setTest(nextTest.test);
        setError("");
      } catch (err) {
        if (!stop) setError(authErrorMessage(err));
      } finally {
        if (!stop) setReady(true);
      }
    }

    load();
    const timer = setInterval(() => {
      Promise.all([
        chatApi.messages(roomId),
        chatApi.multiTest(roomId),
        chatApi.sharedQuestions(roomId),
      ])
        .then(([nextMessages, nextTest, nextShared]) => {
          if (stop) return;
          setMessages(nextMessages.messages);
          setTest(nextTest.test);
          setShared(nextShared.questions);
        })
        .catch(() => {});
    }, 4000);

    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [roomId]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleShare() {
    const next = !shareQuestions;
    setShareQuestions(next);
    try {
      const saved = await chatApi.setShare(roomId, next);
      setShareQuestions(saved.shareQuestions);
      const listed = await chatApi.sharedQuestions(roomId);
      setShared(listed.questions);
    } catch (err) {
      setShareQuestions(!next);
      setError(authErrorMessage(err));
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    try {
      const message = await chatApi.send(roomId, body);
      setMessages((current) => [...current, message]);
    } catch (err) {
      setDraft(body);
      setError(authErrorMessage(err));
    }
  }

  const remaining =
    test?.status === "live" && test.endsAt
      ? Math.max(0, Math.ceil((new Date(test.endsAt).getTime() - now) / 1000))
      : null;
  const label = room ? formatRoomLabel(room.scope, room.label) : "Room";
  const scopeLabel = room?.scope === "domain" ? "Domain" : "Title";

  if (!ready) {
    return <Loading label="Loading room..." />;
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-4 pb-40 lg:pb-0">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{scopeLabel} room</p>
        <h1 className="text-2xl font-semibold">{label}</h1>
        <p className="mt-1 text-sm text-muted">
          Discuss questions with people who study the same {scopeLabel.toLowerCase()}.
        </p>
      </div>

      {error ? <Notice>{error}</Notice> : null}

      <section className="rounded-2xl border border-line bg-card p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold">Show my questions</p>
            <p className="mt-1 text-sm text-muted">
              When this is on, other people in this room can see your questions for this{" "}
              {scopeLabel.toLowerCase()}. Answers stay hidden. Multi-tests are built from shared questions.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={shareQuestions}
            onClick={toggleShare}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${
              shareQuestions ? "bg-mint" : "bg-line"
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition ${
                shareQuestions ? "left-5" : "left-0.5"
              }`}
            />
          </button>
        </div>
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-mint"
          onClick={() => setShowShared((value) => !value)}
        >
          {showShared ? "Hide shared questions" : `Shared questions (${shared.length})`}
        </button>
        {showShared ? (
          <div className="mt-3 grid gap-3">
            {shared.length === 0 ? (
              <p className="text-sm text-muted">Nobody in this room is sharing questions yet.</p>
            ) : (
              shared.map((question) => (
                <article key={question.id} className="rounded-xl border border-line p-3">
                  <p className="text-xs font-semibold uppercase text-muted">
                    {question.owner} · {question.type.replace(/_/g, " ")}
                  </p>
                  <p className="mt-1 leading-6">{question.question}</p>
                  {question.options?.length ? (
                    <ul className="mt-2 list-disc pl-5 text-sm text-muted">
                      {question.options.map((option) => (
                        <li key={option}>{option}</li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              ))
            )}
          </div>
        ) : null}
      </section>

      <MultiTestPanel
        roomId={roomId}
        test={test}
        busy={busy}
        duration={duration}
        count={count}
        remaining={remaining}
        userId={user?.id}
        onDuration={setDuration}
        onCount={setCount}
        onTest={setTest}
        run={run}
      />

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="font-semibold">Discussion</h2>
        <div className="mt-3 grid max-h-[28rem] gap-3 overflow-y-auto">
          {messages.length === 0 ? (
            <p className="text-sm text-muted">No messages yet. Start the discussion.</p>
          ) : (
            messages.map((message) => {
              const mine = message.userId === user?.id;
              return (
                <div key={message.id} className={mine ? "text-right" : ""}>
                  <p className="text-xs font-semibold text-muted">
                    {mine ? "You" : message.author}
                    <span className="font-medium"> · {formatMessageTime(message.createdAt)}</span>
                  </p>
                  <p className="mt-1 inline-block max-w-[90%] rounded-2xl bg-mint-soft px-3 py-2 text-left leading-6">
                    {message.body}
                  </p>
                </div>
              );
            })
          )}
        </div>
        <form
          onSubmit={send}
          className="fixed inset-x-0 z-50 grid gap-2 border-t border-line bg-card px-4 py-3 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] lg:static lg:inset-auto lg:z-auto lg:mt-4 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:bottom-auto"
          style={keyboardOverlap > 80 ? { bottom: keyboardOverlap } : undefined}
        >
          <TextArea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a message"
            maxLength={1000}
          />
          <Button type="submit" disabled={!draft.trim()}>
            Send
          </Button>
        </form>
      </section>
    </div>
  );
}

function useKeyboardOverlap() {
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const sync = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) {
        setOverlap(0);
        return;
      }
      setOverlap(Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height));
    };

    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return overlap;
}

function MultiTestPanel({
  roomId,
  test,
  busy,
  duration,
  count,
  remaining,
  userId,
  onDuration,
  onCount,
  onTest,
  run,
}: {
  roomId: string;
  test: MultiTestView | null;
  busy: boolean;
  duration: number;
  count: number;
  remaining: number | null;
  userId?: string;
  onDuration: (value: number) => void;
  onCount: (value: number) => void;
  onTest: (test: MultiTestView | null) => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
}) {
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});

  async function apply(request: Promise<{ test: MultiTestView | null }>) {
    const result = await request;
    onTest(result.test);
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <h2 className="font-semibold">Multi-test</h2>
      <p className="mt-1 text-sm text-muted">
        A timed test for people in this room. Once it starts, nobody else can join. Leaving early still
        scores the answers you have given. Scores are visible only to people who took it.
      </p>

      {!test || test.status === "ended" || test.message ? (
        <div className="mt-3 grid gap-3">
          {test?.message ? <p className="text-sm">{test.message}</p> : null}
          {!test || test.status === "ended" ? (
            <>
              <Choice label="Minutes" values={DURATIONS} selected={duration} onSelect={onDuration} />
              <Choice label="Questions" values={COUNTS} selected={count} onSelect={onCount} />
              <Button
                disabled={busy}
                onClick={() => run(() => apply(chatApi.createTest(roomId, duration, count)))}
              >
                Open a multi-test
              </Button>
            </>
          ) : null}
        </div>
      ) : null}

      {test && !test.message && test.status === "lobby" ? (
        <div className="mt-3 grid gap-3">
          <p className="text-sm">
            {test.hostName} opened a {Math.round((test.durationSeconds ?? 0) / 60)} minute test for up to{" "}
            {test.questionCount} questions.
          </p>
          <ParticipantList test={test} userId={userId} />
          <div className="flex flex-wrap gap-2">
            {test.canJoin ? (
              <Button disabled={busy} onClick={() => run(() => apply(chatApi.joinTest(roomId)))}>
                Join multi-test
              </Button>
            ) : null}
            {test.isHost ? (
              <Button disabled={busy} onClick={() => run(() => apply(chatApi.startTest(roomId)))}>
                Start now
              </Button>
            ) : null}
            {test.isParticipant ? (
              <Button variant="secondary" disabled={busy} onClick={() => run(() => apply(chatApi.leaveTest(roomId)))}>
                {test.isHost ? "Cancel" : "Leave lobby"}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {test && !test.message && test.isParticipant && test.status !== "lobby" ? (
        <div className="mt-3 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              {test.status === "live" && remaining != null
                ? `Time left ${formatClock(remaining)}`
                : "Test finished"}
            </p>
            {test.myStatus === "finished" ? (
              <p className="text-sm font-semibold text-mint">
                Your score {test.myScore ?? 0}/{test.myMaxScore ?? 0}
              </p>
            ) : null}
          </div>
          {test.status === "live" && test.myStatus === "joined" ? (
            <div className="grid gap-3">
              {(test.questions ?? []).map((question) => {
                const saved = test.myAnswers?.[question.id];
                const options =
                  question.options?.length
                    ? question.options
                    : question.type === "TRUE_FALSE"
                      ? ["True", "False"]
                      : [];
                return (
                  <article key={question.id} className="rounded-xl border border-line p-3">
                    <p className="text-xs font-semibold uppercase text-muted">
                      {question.position}. {question.type.replace(/_/g, " ")}
                    </p>
                    <p className="mt-1 leading-6">{question.question}</p>
                    {options.length ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {options.map((option) => (
                          <Button
                            key={option}
                            variant={saved === option ? "primary" : "secondary"}
                            disabled={busy}
                            onClick={() =>
                              run(() => apply(chatApi.answer(roomId, question.id, option)))
                            }
                          >
                            {option}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <form
                        className="mt-2 flex gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const value = textAnswers[question.id] ?? String(saved ?? "");
                          run(() => apply(chatApi.answer(roomId, question.id, value)));
                        }}
                      >
                        <input
                          value={textAnswers[question.id] ?? String(saved ?? "")}
                          onChange={(event) =>
                            setTextAnswers((current) => ({
                              ...current,
                              [question.id]: event.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-line bg-card px-3 py-2 text-sm"
                        />
                        <Button type="submit" variant="secondary" disabled={busy}>
                          Save
                        </Button>
                      </form>
                    )}
                  </article>
                );
              })}
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => run(() => apply(chatApi.finishTest(roomId)))}>
                  Finish and show my score
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => run(() => apply(chatApi.leaveTest(roomId)))}>
                  Leave and score me
                </Button>
              </div>
            </div>
          ) : null}
          <ParticipantList test={test} userId={userId} />
        </div>
      ) : null}
    </section>
  );
}

function Choice({
  label,
  values,
  selected,
  onSelect,
}: {
  label: string;
  values: number[];
  selected: number;
  onSelect: (value: number) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <div className="flex gap-2">
        {values.map((value) => (
          <Button key={value} variant={selected === value ? "primary" : "secondary"} onClick={() => onSelect(value)}>
            {value}
          </Button>
        ))}
      </div>
    </div>
  );
}

function ParticipantList({ test, userId }: { test: MultiTestView; userId?: string }) {
  return (
    <ul className="grid gap-1 text-sm">
      {(test.participants ?? []).map((participant) => (
        <li key={participant.userId} className="flex justify-between gap-3">
          <span>
            {participant.userId === userId ? "You" : participant.name}
            {participant.userId === test.hostId ? " · host" : ""}
          </span>
          <span className="text-muted">
            {participant.status === "finished"
              ? `${participant.score ?? 0}/${participant.maxScore ?? 0}${participant.leftEarly ? " · left early" : ""}`
              : "Still in"}
          </span>
        </li>
      ))}
    </ul>
  );
}
