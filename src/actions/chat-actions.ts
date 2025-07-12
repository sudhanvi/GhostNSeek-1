
"use server";

import { db } from "@/lib/firebase-admin";
import {
  Timestamp,
  FieldValue
} from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { generateClueCardContent, GenerateClueCardContentInput, GenerateClueCardContentOutput } from "@/ai/flows/generate-clue-card-content";
import { generateNftArt, GenerateNftArtInput, GenerateNftArtOutput } from "@/ai/flows/generate-nft-art";
import { moderateMessage } from "@/ai/flows/moderate-message";
import { generateAudioMemory, GenerateAudioMemoryInput, GenerateAudioMemoryOutput } from "@/ai/flows/generate-audio-memory";

export async function findOrCreateLobby(userId: string): Promise<{ lobbyId: string }> {
  const lobbiesRef = db.collection("lobbies");

  // A transaction-less approach that is more robust.
  // 1. Find a waiting lobby
  const waitingQuery = lobbiesRef
      .where("status", "==", "waiting")
      .where("participantCount", "==", 1)
      .limit(1);

  const waitingLobbiesSnapshot = await waitingQuery.get();
  
  const waitingLobby = waitingLobbiesSnapshot.docs.find(doc => doc.data().participantIds[0] !== userId);

  // 2. If a suitable lobby is found, try to join it
  if (waitingLobby) {
      try {
          await waitingLobby.ref.update({
              participantIds: FieldValue.arrayUnion(userId),
              participantCount: FieldValue.increment(1),
              status: "active",
              endsAt: Timestamp.fromMillis(Date.now() + 3 * 60 * 1000), // 3 minutes from now
          });
          revalidatePath("/");
          return { lobbyId: waitingLobby.id };
      } catch (error) {
          // This could fail if another user joined in the meantime.
          // In this case, we'll fall through and create a new lobby.
          console.warn("Could not join lobby, creating a new one.", error);
      }
  }

  // 3. Otherwise, create a new lobby
  const newLobbyRef = lobbiesRef.doc();
  await newLobbyRef.set({
      participantIds: [userId],
      participantCount: 1,
      status: "waiting",
      createdAt: Timestamp.now(),
      endsAt: null,
  });
  revalidatePath("/");
  return { lobbyId: newLobbyRef.id };
}


export async function sendMessage(lobbyId: string, userId: string, text: string) {
  if (!text.trim()) return;

  const isSafe = await moderateMessage({ message: text });
  if (!isSafe) {
    // Optionally, you could return a specific error to the client
    // For now, we just won't save the message.
    console.log(`Message from ${userId} blocked by moderation.`);
    return { success: false, reason: 'blocked' };
  }

  const messagesRef = db.collection(`lobbies/${lobbyId}/messages`);
  await messagesRef.add({
    text,
    senderId: userId,
    createdAt: Timestamp.now(),
  });
  return { success: true };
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

export async function extendChat(lobbyId: string) {
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();
    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }
    const lobby = lobbyDoc.data();
    const currentEndsAt = lobby?.endsAt.toDate();
    if (!currentEndsAt) {
      // Chat hasn't started, can't extend
      return { success: false, message: "Chat must be active to extend." };
    }
    const newEndsAt = new Date(currentEndsAt.getTime() + 3 * 60 * 1000); // Add 3 minutes

    try {
        await lobbyRef.update({
            endsAt: Timestamp.fromDate(newEndsAt),
        });
        revalidatePath(`/`);
        return { success: true };
    } catch (error) {
        console.error("Failed to extend chat:", error);
        return { success: false };
    }
}

export async function getAndGenerateNftArt(lobbyId: string): Promise<GenerateNftArtOutput | null> {
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data()!;
    if (lobbyData.nftImageUrl) {
        return { imageUrl: lobbyData.nftImageUrl, uniqueCode: lobbyData.clueData.uniqueCode };
    }
    
    if (!lobbyData.clueData) {
        // This should not happen if the user comes from the clue card page
        await getClueCardData(lobbyId);
    }
    
    const updatedLobbyDoc = await lobbyRef.get();
    const updatedLobbyData = updatedLobbyDoc.data()!;

    const aiInput: GenerateNftArtInput = {
        tags: updatedLobbyData.clueData.tags,
        bulletPoints: updatedLobbyData.clueData.bulletPoints,
    };
    
    const nftArt = await generateNftArt(aiInput);

    await lobbyRef.update({ nftImageUrl: nftArt.imageUrl });

    return { ...nftArt, uniqueCode: updatedLobbyData.clueData.uniqueCode };
}

export async function getAndGenerateAudioMemory(lobbyId: string): Promise<GenerateAudioMemoryOutput | null> {
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data()!;
    if (lobbyData.audioMemoryUrl) {
        return { audioUrl: lobbyData.audioMemoryUrl };
    }

    const messagesRef = db.collection(`lobbies/${lobbyId}/messages`);
    const messagesQuery = messagesRef.orderBy('createdAt');
    const messagesSnapshot = await messagesQuery.get();

    if (messagesSnapshot.empty) {
        throw new Error("Cannot generate audio memory for an empty chat.");
    }

    const transcript: string[] = messagesSnapshot.docs
        .map(doc => {
            const data = doc.data();
            // We use simple "Speaker1" and "Speaker2" based on the participant order.
            const speaker = data.senderId === lobbyData.participantIds[0] ? 'Speaker1' : 'Speaker2';
            return `${speaker}: ${data.text}`;
        });

    const aiInput: GenerateAudioMemoryInput = { transcript };
    const { audioUrl } = await generateAudioMemory(aiInput);

    await lobbyRef.update({ audioMemoryUrl: audioUrl });

    return { audioUrl };
}
