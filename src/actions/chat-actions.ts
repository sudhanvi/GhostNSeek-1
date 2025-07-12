"use server";

import { db } from "@/lib/firebase-admin";
import {
  collection,
  query,
  where,
  limit,
  runTransaction,
  doc,
  addDoc,
  getDocs,
  Timestamp
} from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { generateClueCardContent, GenerateClueCardContentInput, GenerateClueCardContentOutput } from "@/ai/flows/generate-clue-card-content";

export async function findOrCreateLobby(userId: string): Promise<{ lobbyId: string }> {
  const lobbiesRef = collection(db, "lobbies");

  try {
    const lobbyId = await runTransaction(db, async (transaction) => {
      const q = query(
        lobbiesRef,
        where("status", "==", "waiting"),
        where("participantCount", "==", 1),
        limit(1)
      );
      const waitingLobbiesSnapshot = await transaction.get(q);

      if (!waitingLobbiesSnapshot.empty) {
        const lobbyDoc = waitingLobbiesSnapshot.docs[0];
        transaction.update(lobbyDoc.ref, {
          participantIds: [...lobbyDoc.data().participantIds, userId],
          participantCount: 2,
          status: "active",
          endsAt: Timestamp.fromMillis(Date.now() + 5 * 60 * 1000), // 5 minutes
        });
        return lobbyDoc.id;
      } else {
        const newLobbyRef = doc(collection(db, "lobbies"));
        transaction.set(newLobbyRef, {
          participantIds: [userId],
          participantCount: 1,
          status: "waiting",
          createdAt: Timestamp.now(),
          endsAt: null,
        });
        return newLobbyRef.id;
      }
    });

    revalidatePath("/");
    return { lobbyId };
  } catch (error) {
    console.error("Transaction failed: ", error);
    throw new Error("Failed to find or create lobby.");
  }
}

export async function sendMessage(lobbyId: string, userId: string, text: string) {
  if (!text.trim()) return;
  const messagesRef = collection(db, `lobbies/${lobbyId}/messages`);
  await addDoc(messagesRef, {
    text,
    senderId: userId,
    createdAt: Timestamp.now(),
  });
}

export async function endChat(lobbyId: string) {
    const lobbyRef = doc(db, `lobbies/${lobbyId}`);
    try {
        await runTransaction(db, async (transaction) => {
            const lobbyDoc = await transaction.get(lobbyRef);
            if (lobbyDoc.exists() && lobbyDoc.data().status !== 'ended') {
                transaction.update(lobbyRef, { status: "ended" });
            }
        });
        revalidatePath(`/clue/${lobbyId}`);
        return { success: true };
    } catch (error) {
        console.error("Failed to end chat:", error);
        return { success: false };
    }
}

export async function getClueCardData(lobbyId: string): Promise<GenerateClueCardContentOutput & { generatedAt: string } | null> {
    const lobbyRef = doc(db, `lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists()) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data();
    if (lobbyData.clueData) {
        return { ...lobbyData.clueData, generatedAt: (lobbyData.clueData.generatedAt.toDate()).toISOString() };
    }
    
    const messagesRef = collection(db, `lobbies/${lobbyId}/messages`);
    const messagesQuery = query(messagesRef, where('createdAt', '!=', null));
    const messagesSnapshot = await getDocs(messagesQuery);

    if (messagesSnapshot.empty) {
        const defaultClue = {
            uniqueCode: `#GH-${String(Math.floor(10000 + Math.random() * 90000))}`,
            tags: ["mystery", "silence", "ghosting"],
            bulletPoints: [
                "A connection was made, but no words were exchanged.",
                "Two spirits passed in the digital night.",
                "The silence itself is the clue.",
            ],
            generatedAt: Timestamp.now()
        };
        await lobbyRef.update({ clueData: defaultClue });
        return { ...defaultClue, generatedAt: (defaultClue.generatedAt.toDate()).toISOString() };
    }
    
    const transcript: string[] = messagesSnapshot.docs
        .sort((a, b) => a.data().createdAt.toMillis() - b.data().createdAt.toMillis())
        .map(doc => {
            const data = doc.data();
            return `${data.senderId.substring(0, 5)}: ${data.text}`;
        });

    const aiInput: GenerateClueCardContentInput = { transcript };
    const clueData = await generateClueCardContent(aiInput);

    const finalClueData = {
        ...clueData,
        generatedAt: Timestamp.now(),
    };

    await lobbyRef.update({ clueData: finalClueData });

    return { ...finalClueData, generatedAt: (finalClueData.generatedAt.toDate()).toISOString() };
}
