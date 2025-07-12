"use server";

import { db } from "@/lib/firebase-admin";
import {
  Timestamp,
  FieldValue
} from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { generateClueCardContent, GenerateClueCardContentInput, GenerateClueCardContentOutput } from "@/ai/flows/generate-clue-card-content";

export async function findOrCreateLobby(userId: string): Promise<{ lobbyId: string }> {
  const lobbiesRef = db.collection("lobbies");

  try {
    const lobbyId = await db.runTransaction(async (transaction) => {
      // Find a waiting lobby with exactly one participant.
      const q = lobbiesRef
        .where("status", "==", "waiting")
        .where("participantCount", "==", 1)
        .limit(1);
      
      const waitingLobbiesSnapshot = await transaction.get(q);
      
      // Since we can't use a "not-in" query on the creator's ID, 
      // we fetch one document and then check if it's from a different user.
      const suitableLobbyDoc = waitingLobbiesSnapshot.docs.find(doc => {
          const data = doc.data();
          // Ensure participantIds exists and the first participant is not the current user
          return data.participantIds && data.participantIds.length > 0 && data.participantIds[0] !== userId;
      });

      if (suitableLobbyDoc) {
        // Join the existing lobby
        transaction.update(suitableLobbyDoc.ref, {
          participantIds: FieldValue.arrayUnion(userId),
          participantCount: FieldValue.increment(1),
          status: "active",
          endsAt: Timestamp.fromMillis(Date.now() + 5 * 60 * 1000), // 5 minutes from now
        });
        return suitableLobbyDoc.id;
      } else {
        // No suitable lobby found, create a new one
        const newLobbyRef = lobbiesRef.doc();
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
  const messagesRef = db.collection(`lobbies/${lobbyId}/messages`);
  await messagesRef.add({
    text,
    senderId: userId,
    createdAt: Timestamp.now(),
  });
}

export async function endChat(lobbyId: string) {
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    try {
        await db.runTransaction(async (transaction) => {
            const lobbyDoc = await transaction.get(lobbyRef);
            if (lobbyDoc.exists && lobbyDoc.data()!.status !== 'ended') {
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
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data()!;
    if (lobbyData.clueData) {
        const clueData = lobbyData.clueData;
        const generatedAt = clueData.generatedAt instanceof Timestamp
            ? clueData.generatedAt.toDate().toISOString()
            : new Date(clueData.generatedAt._seconds * 1000).toISOString();
        return { ...clueData, generatedAt };
    }
    
    const messagesRef = db.collection(`lobbies/${lobbyId}/messages`);
    const messagesQuery = messagesRef.orderBy('createdAt');
    const messagesSnapshot = await messagesQuery.get();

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

    const generatedAt = finalClueData.generatedAt instanceof Timestamp
        ? finalClueData.generatedAt.toDate().toISOString()
        : new Date(finalClueData.generatedAt._seconds * 1000).toISOString();

    return { ...finalClueData, generatedAt };
}
