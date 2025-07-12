
"use server";

import { db, storage } from "@/lib/firebase-admin";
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

// Helper to convert Firestore Timestamps to serializable strings
function serializeFirestoreData(data: any): any {
    if (!data) return data;
    if (Array.isArray(data)) {
        return data.map(serializeFirestoreData);
    }
    if (typeof data === 'object' && data !== null) {
        if (data instanceof Timestamp) {
            return data.toDate().toISOString();
        }
        const newObj: { [key: string]: any } = {};
        for (const key in data) {
            newObj[key] = serializeFirestoreData(data[key]);
        }
        return newObj;
    }
    return data;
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
        const serializedClueData = serializeFirestoreData(lobbyData.clueData);
        return {
            p1Clues: { ...serializedClueData.participant1Clues, generatedAt: serializedClueData.generatedAt, isForParticipant1: isParticipant1 },
            p2Clues: { ...serializedClueData.participant2Clues, generatedAt: serializedClueData.generatedAt, isForParticipant1: !isParticipant1 }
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

    const serializedFinalData = serializeFirestoreData(finalClueData);
    
    return {
        p1Clues: { ...serializedFinalData.participant1Clues, generatedAt: serializedFinalData.generatedAt, isForParticipant1: isParticipant1 },
        p2Clues: { ...serializedFinalData.participant2Clues, generatedAt: serializedFinalData.generatedAt, isForParticipant1: !isParticipant1 }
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
    return serializeFirestoreData(lobbyDoc.data());
}

async function uploadImageToStorage(dataUrl: string, destination: string): Promise<string> {
    const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
    if (!bucketName) {
        throw new Error("Storage bucket name must be configured in server environment variables.");
    }
    const bucket = storage.bucket(bucketName);
    // eslint-disable-next-line no-useless-escape
    const match = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!match) {
        throw new Error('Invalid data URL.');
    }

    const [_, mimeType, base64Data] = match;
    const buffer = Buffer.from(base64Data, 'base64');
    const file = bucket.file(destination);

    await file.save(buffer, {
        metadata: { contentType: mimeType },
    });

    // Make the file public and get its URL
    await file.makePublic();
    return file.publicUrl();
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
    
    const isParticipant1 = lobbyData.participantIds[0] === userId;
    const cluesForArt = isParticipant1 ? lobbyData.clueData.participant1Clues : lobbyData.clueData.participant2Clues;

    const aiInput: GenerateNftArtInput = {
        tags: cluesForArt.tags,
        bulletPoints: cluesForArt.bulletPoints,
        uniqueCode: cluesForArt.uniqueCode,
    };
    
    const nftArt = await generateNftArt(aiInput);

    // Upload image to Firebase Storage instead of saving base64 to Firestore
    const destinationPath = `nfts/${lobbyId}/${Date.now()}.png`;
    const publicUrl = await uploadImageToStorage(nftArt.imageUrl, destinationPath);
    
    await lobbyRef.update({ nftImageUrl: publicUrl });
    revalidatePath(`/craft/${lobbyId}`);
    revalidatePath(`/nft/${lobbyId}`);

    return { imageUrl: publicUrl, uniqueCode: nftArt.uniqueCode };
}


export async function getPublicLobbies() {
    const lobbiesRef = db.collection("lobbies");
    const snapshot = await lobbiesRef
        .where('clueData', '!=', null)
        .orderBy('clueData.generatedAt', 'desc')
        .limit(20)
        .get();

    if (snapshot.empty) {
        return [];
    }
    
    const lobbies = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));
    
    return serializeFirestoreData(lobbies);
}
