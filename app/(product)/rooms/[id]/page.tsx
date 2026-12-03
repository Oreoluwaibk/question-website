"use client";

import { useParams } from "next/navigation";
import { BackLink } from "@/components/product-ui";
import { ChatRoomPanel } from "@/components/ChatRoom";

export default function RoomPage() {
  const params = useParams<{ id: string }>();
  const roomId = params.id;

  return (
    <div>
      <BackLink href="/rooms">All rooms</BackLink>
      {roomId ? <ChatRoomPanel roomId={roomId} /> : null}
    </div>
  );
}
