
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
import { auth } from "@/lib/firebase-admin";

async function getUserIdFromToken(idToken: string | undefined): Promise<string> {
    if (!idToken) {
        throw new Error("Authentication token not found.");
    }
    try {
        const decodedToken = await auth.verifyIdToken(idToken);
        return decodedToken.uid;
    } catch (error) {
        console.error("Error verifying auth token:", error);
        throw new Error("Invalid authentication token.");
    }
}


export async function findOrCreateLobby(idToken: string): Promise<{ lobbyId: string }> {
  const userId = await getUserIdFromToken(idToken);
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


export async function sendMessage(idToken: string, lobbyId: string, text: string) {
  const userId = await getUserIdFromToken(idToken);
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

export type ClueCardData = GenerateClueCardContentOutput['participant1Clues'] & {
    generatedAt: string;
    isForParticipant1: boolean;
};

export async function getClueCardData(idToken: string, lobbyId: string): Promise<ClueCardData | null> {
    const currentUserId = await getUserIdFromToken(idToken);
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data()!;

    // Determine if the current user is participant 1 or 2
    const isParticipant1 = lobbyData.participantIds[0] === currentUserId;

    if (lobbyData.clueData) {
        const clueData = lobbyData.clueData;
        const generatedAt = clueData.generatedAt instanceof Timestamp
            ? clueData.generatedAt.toDate().toISOString()
            : new Date(clueData.generatedAt._seconds * 1000).toISOString();
        
        // Return the correct set of clues for the current user
        const userClues = isParticipant1 ? clueData.participant1Clues : clueData.participant2Clues;

        return { ...userClues, generatedAt, isForParticipant1 };
    }
    
    const messagesRef = db.collection(`lobbies/${lobbyId}/messages`);
    const messagesQuery = messagesRef.orderBy('createdAt');
    const messagesSnapshot = await messagesQuery.get();

    if (messagesSnapshot.empty) {
        const defaultClues = {
            uniqueCode: `#GH-${String(Math.floor(10000 + Math.random() * 90000))}`,
            tags: ["mystery", "silence", "ghosting"],
            bulletPoints: [
                "A connection was made, but no words were exchanged.",
                "Two spirits passed in the digital night.",
                "The silence itself is the clue.",
            ],
        };
        const defaultClueData = {
            participant1Clues: defaultClues,
            participant2Clues: defaultClues,
            generatedAt: Timestamp.now()
        };

        await lobbyRef.update({ clueData: defaultClueData });

        return { ...defaultClues, generatedAt: (defaultClueData.generatedAt.toDate()).toISOString(), isForParticipant1 };
    }
    
    const transcript = messagesSnapshot.docs.map(doc => {
        const data = doc.data();
        const speaker = data.senderId === lobbyData.participantIds[0] ? 'User 1' : 'User 2';
        return `${speaker}: ${data.text}`;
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

    const userClues = isParticipant1 ? finalClueData.participant1Clues : finalClueData.participant2Clues;

    return { ...userClues, generatedAt, isForParticipant1 };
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
        // This logic is tricky with two clue cards. We'll use P1's code for simplicity.
        return { imageUrl: lobbyData.nftImageUrl, uniqueCode: lobbyData.clueData?.participant1Clues?.uniqueCode || "" };
    }
    
    if (!lobbyData.clueData) {
        throw new Error("Clue card data must be generated before creating NFT art.");
    }
    
    const cluesForArt = lobbyData.clueData.participant1Clues; // Use P1's clues as a base for a unified art piece

    const aiInput: GenerateNftArtInput = {
        tags: cluesForArt.tags,
        bulletPoints: cluesForArt.bulletPoints,
    };
    
    const nftArt = await generateNftArt(aiInput);

    await lobbyRef.update({ nftImageUrl: nftArt.imageUrl });

    return { ...nftArt, uniqueCode: cluesForArt.uniqueCode };
}

export async function getAndGenerateAudioMemory(idToken: string, lobbyId: string): Promise<GenerateAudioMemoryOutput | null> {
    await getUserIdFromToken(idToken); // Auth check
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
