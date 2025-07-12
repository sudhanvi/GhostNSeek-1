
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

  const waitingQuery = lobbiesRef
      .where("status", "==", "waiting")
      .where("participantCount", "==", 1)
      .limit(1);

  const waitingLobbiesSnapshot = await waitingQuery.get();
  
  const waitingLobby = waitingLobbiesSnapshot.docs.find(doc => doc.data().participantIds[0] !== userId);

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
          console.warn("Could not join lobby, creating a new one.", error);
      }
  }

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
        revalidatePath(`/craft/${lobbyId}`);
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

export async function getClueCardData(idToken: string, lobbyId: string): Promise<{ p1Clues: ClueCardData, p2Clues: ClueCardData } | null> {
    const currentUserId = await getUserIdFromToken(idToken);
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data()!;
    const isParticipant1 = lobbyData.participantIds[0] === currentUserId;

    if (lobbyData.clueData) {
        const clueData = lobbyData.clueData;
        const generatedAt = clueData.generatedAt instanceof Timestamp
            ? clueData.generatedAt.toDate().toISOString()
            : new Date(clueData.generatedAt._seconds * 1000).toISOString();
        
        return {
            p1Clues: { ...clueData.participant1Clues, generatedAt, isForParticipant1: isParticipant1 },
            p2Clues: { ...clueData.participant2Clues, generatedAt, isForParticipant1: !isParticipant1 }
        };
    }
    
    const messagesRef = db.collection(`lobbies/${lobbyId}/messages`);
    const messagesQuery = messagesRef.orderBy('createdAt');
    const messagesSnapshot = await messagesQuery.get();

    if (messagesSnapshot.empty) {
         throw new Error("Cannot generate clues for an empty chat.");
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

    const generatedAt = finalClueData.generatedAt.toDate().toISOString();

    return {
        p1Clues: { ...finalClueData.participant1Clues, generatedAt, isForParticipant1: isParticipant1 },
        p2Clues: { ...finalClueData.participant2Clues, generatedAt, isForParticipant1: !isParticipant1 }
    };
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

export async function getLobbyData(lobbyId: string) {
    const lobbyDoc = await db.doc(`lobbies/${lobbyId}`).get();
    if (!lobbyDoc.exists) return null;
    return lobbyDoc.data();
}


export async function getAndGenerateNftArt(idToken: string, lobbyId: string): Promise<GenerateNftArtOutput> {
    const userId = await getUserIdFromToken(idToken);
    const lobbyRef = db.doc(`lobbies/${lobbyId}`);
    const lobbyDoc = await lobbyRef.get();

    if (!lobbyDoc.exists) {
        throw new Error("Lobby not found");
    }

    const lobbyData = lobbyDoc.data()!;
    if (lobbyData.nftImageUrl) {
        return { imageUrl: lobbyData.nftImageUrl, uniqueCode: lobbyData.clueData?.participant1Clues?.uniqueCode || "" };
    }
    
    if (!lobbyData.clueData) {
        throw new Error("Clue card data must be generated before creating NFT art.");
    }
    
    const cluesForArt = lobbyData.clueData.participant1Clues;

    const aiInput: GenerateNftArtInput = {
        tags: cluesForArt.tags,
        bulletPoints: cluesForArt.bulletPoints,
    };
    
    const nftArt = await generateNftArt(aiInput);

    await lobbyRef.update({ nftImageUrl: nftArt.imageUrl });
    revalidatePath(`/craft/${lobbyId}`);
    revalidatePath(`/nft/${lobbyId}`);

    return { ...nftArt, uniqueCode: cluesForArt.uniqueCode };
}
