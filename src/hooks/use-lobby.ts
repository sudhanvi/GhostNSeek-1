"use client";

import { db } from "@/lib/firebase";
import { doc, onSnapshot, collection, query, orderBy, Timestamp } from "firebase/firestore";
import { useEffect, useState } from "react";

export interface Lobby {
  id: string;
  participantIds: string[];
  participantCount: number;
  status: 'waiting' | 'active' | 'ended';
  createdAt: Date;
  endsAt: Date | null;
}

export interface Message {
  id: string;
  text: string;
  senderId: string;
  createdAt: Date;
}

export function useLobby(lobbyId: string) {
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!lobbyId) return;

    setLoading(true);
    const lobbyRef = doc(db, "lobbies", lobbyId);
    const unsubscribeLobby = onSnapshot(lobbyRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setLobby({
          id: docSnap.id,
          ...data,
          createdAt: (data.createdAt as Timestamp)?.toDate(),
          endsAt: (data.endsAt as Timestamp)?.toDate() || null,
        } as Lobby);
      }
      setLoading(false);
    });

    const messagesRef = collection(db, "lobbies", lobbyId, "messages");
    const q = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribeMessages = onSnapshot(q, (querySnapshot) => {
      const msgs = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: (doc.data().createdAt as Timestamp)?.toDate(),
      } as Message));
      setMessages(msgs);
    });

    return () => {
      unsubscribeLobby();
      unsubscribeMessages();
    };
  }, [lobbyId]);

  return { lobby, messages, loading };
}
