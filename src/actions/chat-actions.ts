"use server";

import { db, storage, auth } from "@/lib/firebase-admin";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { generateClueCardContent, GenerateClueCardContentInput, GenerateClueCardContentOutput } from "@/ai/flows/generate-clue-card-content";
import { generateNftArt, GenerateNftArtInput, GenerateNftArtOutput } from "@/ai/flows/generate-nft-art";
import { moderateMessage } from "@/ai/flows/moderate-message";

const CHAT_MS = 3 * 60 * 1000;
const MAX_MESSAGE_LENGTH = 500;
const MAX_MESSAGES_PER_MINUTE = 12;
const LOBBY_ID_PATTERN = /^[A-Za-z0-9]{20}$/;

async function getUserIdFromToken(idToken: string | undefined): Promise<string> {
  if (!idToken || idToken.length > 8192) throw new Error("Authentication required.");
  try {
    const decoded = await auth.verifyIdToken(idToken, true);
    if (!decoded.uid || decoded.firebase?.sign_in_provider !== "anonymous") {
      throw new Error("Anonymous sign-in is required.");
    }
    return decoded.uid;
  } catch {
    throw new Error("Invalid or expired authentication token.");
  }
}

function assertLobbyId(lobbyId: string): void {
  if (!LOBBY_ID_PATTERN.test(lobbyId)) throw new Error("Lobby not found.");
}

function serializeFirestoreData<T>(value: T): T {
  if (value instanceof Timestamp) return value.toDate().toISOString() as T;
  if (Array.isArray(value)) return value.map(serializeFirestoreData) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeFirestoreData(item)])) as T;
  }
  return value;
}

async function requireParticipant(idToken: string, lobbyId: string) {
  const userId = await getUserIdFromToken(idToken);
  assertLobbyId(lobbyId);
  const ref = db.doc(`lobbies/${lobbyId}`);
  const snap = await ref.get();
  const data = snap.data();
  if (!data || !Array.isArray(data.participantIds) || data.participantIds.length > 2 || !data.participantIds.includes(userId)) {
    throw new Error("Lobby not found.");
  }
  return { userId, ref, data };
}

function participantClues(clueData: any, participantIndex: number) {
  const key = participantIndex === 0 ? "participant1Clues" : "participant2Clues";
  const clues = clueData?.[key];
  if (!clues) return null;
  return serializeFirestoreData({ ...clues, generatedAt: clueData.generatedAt });
}

export async function findOrCreateLobby(idToken: string): Promise<{ lobbyId: string }> {
  const userId = await getUserIdFromToken(idToken);
  const lobbies = db.collection("lobbies");
  const userSessionRef = db.doc(`userSessions/${userId}`);
  const lobbyId = await db.runTransaction(async (tx) => {
    const now = Date.now();
    const staleWaitingBefore = now - 10 * 60 * 1000;
    const sessionSnap = await tx.get(userSessionRef);
    const linkedLobbyId = sessionSnap.data()?.activeLobbyId;
    let linkedLobbySnap: FirebaseFirestore.DocumentSnapshot | null = null;

    if (typeof linkedLobbyId === "string" && LOBBY_ID_PATTERN.test(linkedLobbyId)) {
      linkedLobbySnap = await tx.get(lobbies.doc(linkedLobbyId));
      const linked = linkedLobbySnap.data();
      const liveActive = linked?.status === "active" &&
        linked.endsAt instanceof Timestamp && linked.endsAt.toMillis() > now;
      const liveWaiting = linked?.status === "waiting" &&
        linked.createdAt instanceof Timestamp && linked.createdAt.toMillis() > staleWaitingBefore;
      if (linkedLobbySnap.exists && (liveActive || liveWaiting)) return linkedLobbyId;
    }

    // Backfill the pointer for lobbies created before this session index existed.
    const mine = await tx.get(lobbies.where("participantIds", "array-contains", userId).limit(10));
    const existing = mine.docs.find((doc) => {
      const data = doc.data();
      return (data.status === "active" && data.endsAt instanceof Timestamp && data.endsAt.toMillis() > now) ||
        (data.status === "waiting" && data.createdAt instanceof Timestamp && data.createdAt.toMillis() > staleWaitingBefore);
    });
    if (existing) {
      tx.set(userSessionRef, { activeLobbyId: existing.id, updatedAt: Timestamp.now() }, { merge: true });
      return existing.id;
    }

    // Restrict the matchmaking scan to fresh waiting rooms; stale rooms cannot
    // consume the first page and prevent users from being matched.
    const waiting = await tx.get(
      lobbies
        .where("status", "==", "waiting")
        .where("participantCount", "==", 1)
        .where("createdAt", ">", Timestamp.fromMillis(staleWaitingBefore))
        .orderBy("createdAt", "asc")
        .limit(20)
    );
    const candidate = waiting.docs.find((doc) => {
      const data = doc.data();
      return data.participantIds?.length === 1 && data.participantIds[0] !== userId;
    });

    // Close expired sessions found through the session pointer or legacy participant index.
    const staleLobbyRefs = new Map<string, FirebaseFirestore.DocumentReference>();
    if (linkedLobbySnap?.exists) {
      const stale = linkedLobbySnap.data();
      const expiredActive = stale?.status === "active" &&
        (!(stale.endsAt instanceof Timestamp) || stale.endsAt.toMillis() <= now);
      const expiredWaiting = stale?.status === "waiting" &&
        (!(stale.createdAt instanceof Timestamp) || stale.createdAt.toMillis() <= staleWaitingBefore);
      if (expiredActive || expiredWaiting) staleLobbyRefs.set(linkedLobbySnap.id, linkedLobbySnap.ref);
    }
    for (const doc of mine.docs) {
      const stale = doc.data();
      const expiredActive = stale.status === "active" &&
        (!(stale.endsAt instanceof Timestamp) || stale.endsAt.toMillis() <= now);
      const expiredWaiting = stale.status === "waiting" &&
        (!(stale.createdAt instanceof Timestamp) || stale.createdAt.toMillis() <= staleWaitingBefore);
      if (expiredActive || expiredWaiting) staleLobbyRefs.set(doc.id, doc.ref);
    }
    for (const staleRef of staleLobbyRefs.values()) {
      tx.update(staleRef, {
        status: "ended",
        endedAt: Timestamp.now(),
        endedReason: "expired"
      });
    }

    const newEndsAt = Timestamp.fromMillis(now + CHAT_MS);
    if (candidate) {
      tx.update(candidate.ref, {
        participantIds: FieldValue.arrayUnion(userId),
        participantCount: 2,
        status: "active",
        endsAt: newEndsAt,
        activatedAt: Timestamp.now(),
        extensions: 0
      });
      tx.set(userSessionRef, { activeLobbyId: candidate.id, updatedAt: Timestamp.now() }, { merge: true });
      return candidate.id;
    }

    const newLobbyRef = lobbies.doc();
    tx.create(newLobbyRef, {
      participantIds: [userId],
      participantCount: 1,
      status: "waiting",
      createdAt: Timestamp.now(),
      endsAt: null,
      extensions: 0
    });
    tx.set(userSessionRef, { activeLobbyId: newLobbyRef.id, updatedAt: Timestamp.now() }, { merge: true });
    return newLobbyRef.id;
  });
  return { lobbyId };
}

export async function sendMessage(idToken: string, lobbyId: string, inputText: string) {
  if (typeof inputText !== "string") return { success: false, reason: "invalid" as const };
  const text = inputText.trim();
  if (!text || text.length > MAX_MESSAGE_LENGTH) return { success: false, reason: "invalid" as const };
  const { userId, ref, data } = await requireParticipant(idToken, lobbyId);
  const now = Date.now();
  if (data.status !== "active" || !(data.endsAt instanceof Timestamp) || data.endsAt.toMillis() <= now) {
    return { success: false, reason: "closed" as const };
  }
  const bucket = Math.floor(now / 60_000);
  const rateRef = ref.collection("rateLimits").doc(`${userId}_${bucket}`);
  const allowed = await db.runTransaction(async (tx) => {
    const rate = await tx.get(rateRef);
    const count = rate.exists ? Number(rate.data()?.count ?? 0) : 0;
    if (count >= MAX_MESSAGES_PER_MINUTE) return false;
    tx.set(rateRef, { count: count + 1, updatedAt: Timestamp.now(), expireAt: Timestamp.fromMillis((bucket + 2) * 60_000) }, { merge: true });
    return true;
  });
  if (!allowed) return { success: false, reason: "rate_limited" as const };
  const safe = await moderateMessage({ message: text });
  if (!safe) return { success: false, reason: "blocked" as const };
  await db.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    const currentData = current.data();
    if (!currentData || currentData.status !== "active" || !(currentData.endsAt instanceof Timestamp) || currentData.endsAt.toMillis() <= Date.now() || !currentData.participantIds.includes(userId)) {
      throw new Error("This chat has ended.");
    }
    const messageRef = ref.collection("messages").doc();
    tx.create(messageRef, { text, senderId: userId, createdAt: Timestamp.now(), expireAt: Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000) });
  });
  return { success: true };
}

export async function endChat(idToken: string, lobbyId: string) {
  const { userId, ref } = await requireParticipant(idToken, lobbyId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data();
    if (!data || !data.participantIds.includes(userId)) throw new Error("Lobby not found.");
    if (data.status !== "ended") tx.update(ref, { status: "ended", endedAt: Timestamp.now(), endedBy: userId });
  });
  revalidatePath(`/craft/${lobbyId}`);
  return { success: true };
}

export type ClueCardData = GenerateClueCardContentOutput["participant1Clues"] & {
  generatedAt: string;
  isForParticipant1: boolean;
};

export async function getClueCardData(idToken: string, lobbyId: string): Promise<{ p1Clues: ClueCardData; p2Clues: ClueCardData } | null> {
  const { userId, ref, data } = await requireParticipant(idToken, lobbyId);
  if (data.status !== "ended") throw new Error("End the chat before generating clues.");
  const participantIndex = data.participantIds.indexOf(userId);
  if (participantIndex < 0 || data.participantIds.length !== 2) throw new Error("Both participants are required.");
  let clueData = data.clueData;
  if (!clueData) {
    const messages = await ref.collection("messages").orderBy("createdAt", "asc").limit(100).get();
    if (messages.empty) throw new Error("There are no messages to generate clues from.");
    const transcript = messages.docs.map((doc) => {
      const message = doc.data();
      const speaker = message.senderId === data.participantIds[0] ? "User 1" : "User 2";
      return `${speaker}: ${String(message.text).slice(0, MAX_MESSAGE_LENGTH)}`;
    });
    const generated = await generateClueCardContent({ transcript } as GenerateClueCardContentInput);
    const generatedAt = Timestamp.now();
    const stored = { ...generated, generatedAt };
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(ref);
      const freshData = fresh.data();
      if (!freshData || freshData.status !== "ended" || !freshData.participantIds.includes(userId)) throw new Error("Lobby state changed.");
      if (!freshData.clueData) tx.update(ref, { clueData: stored });
    });
    const saved = await ref.get();
    clueData = saved.data()?.clueData;
  }
  const participant1Clues = participantClues(clueData, 0);
  const participant2Clues = participantClues(clueData, 1);
  if (!participant1Clues || !participant2Clues) throw new Error("Clue generation did not produce both cards.");

  // Both cards are part of the mutual matching experience, but this data is
  // returned only after verifying that the caller is one of the two participants.
  return {
    p1Clues: { ...participant1Clues, isForParticipant1: participantIndex === 0 } as ClueCardData,
    p2Clues: { ...participant2Clues, isForParticipant1: participantIndex === 1 } as ClueCardData
  };
}

// Payment confirmation is deliberately not accepted from the browser. A verified payment-provider webhook
// and idempotent entitlement record must be added before paid extensions are enabled.
export async function extendChat(idToken: string, lobbyId: string) {
  // Authenticate the caller even though the feature is disabled. This prevents
  // an unauthenticated endpoint from becoming a future bypass if the UI changes.
  await requireParticipant(idToken, lobbyId);
  // A verified provider webhook and an idempotent entitlement check are required
  // before an extension can be granted.
  return { success: false, message: "Payment verification is not configured." };
}

export async function getLobbyData(lobbyId: string) {
  assertLobbyId(lobbyId);
  const data = (await db.doc(`lobbies/${lobbyId}`).get()).data();
  if (!data?.clueData || !data?.publishedAt) return null;
  return serializeFirestoreData({ clueData: data.publicClueData ?? null, nftImageUrl: data.publicNftImageUrl ?? null });
}

async function uploadImageToStorage(dataUrl: string, destination: string): Promise<string> {
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  if (!bucketName) throw new Error("Storage bucket is not configured.");
  const match = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error("Invalid generated image format.");
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 8 * 1024 * 1024) throw new Error("Generated image exceeds the 8 MB limit.");
  const bucket = storage.bucket(bucketName);
  const file = bucket.file(destination);
  await file.save(buffer, { resumable: false, metadata: { contentType: `image/${match[1]}`, cacheControl: "private, max-age=300" } });
  const [signedUrl] = await file.getSignedUrl({ action: "read", expires: Date.now() + 15 * 60 * 1000 });
  return signedUrl;
}

export async function getAndGenerateNftArt(idToken: string, lobbyId: string): Promise<GenerateNftArtOutput> {
  const { userId, ref, data } = await requireParticipant(idToken, lobbyId);
  if (data.status !== "ended" || !data.clueData) throw new Error("Clues must be generated after the chat ends.");
  const participantIndex = data.participantIds.indexOf(userId);
  const key = participantIndex === 0 ? "participant1Clues" : "participant2Clues";
  const clues = data.clueData[key];
  if (!clues) throw new Error("Your clue card is not available.");

  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  if (!bucketName) throw new Error("Storage bucket is not configured.");

  // Persist a private object path instead of an expiring download URL. A fresh
  // short-lived signed URL is issued only after participant authorization.
  const claim = await db.runTransaction(async (tx) => {
    const fresh = await tx.get(ref);
    const current = fresh.data();
    if (!current || current.status !== "ended" || !current.participantIds.includes(userId)) {
      throw new Error("Lobby state changed.");
    }

    const existingPath = current.nftObjectPaths?.[userId];
    if (typeof existingPath === "string") return { state: "ready" as const, path: existingPath };

    const generatingAt = current.nftGeneratingAt?.[userId];
    if (generatingAt instanceof Timestamp && generatingAt.toMillis() > Date.now() - 10 * 60 * 1000) {
      return { state: "busy" as const };
    }

    tx.update(ref, { [`nftGeneratingAt.${userId}`]: Timestamp.now() });
    return { state: "claimed" as const };
  });

  if (claim.state === "busy") throw new Error("Your artwork is already being generated. Please retry shortly.");

  if (claim.state === "ready") {
    const file = storage.bucket(bucketName).file(claim.path);
    const [imageUrl] = await file.getSignedUrl({ action: "read", expires: Date.now() + 15 * 60 * 1000 });
    return { imageUrl, uniqueCode: clues.uniqueCode };
  }

  try {
    const art = await generateNftArt({
      tags: clues.tags,
      bulletPoints: clues.bulletPoints,
      uniqueCode: clues.uniqueCode
    } as GenerateNftArtInput);
    const objectPath = `nfts/${lobbyId}/${userId}/${Date.now()}.png`;
    const imageUrl = await uploadImageToStorage(art.imageUrl, objectPath);

    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(ref);
      const current = fresh.data();
      if (!current || current.status !== "ended" || !current.participantIds.includes(userId)) {
        throw new Error("Lobby state changed while generating artwork.");
      }
      if (!current.nftObjectPaths?.[userId]) {
        tx.update(ref, {
          [`nftObjectPaths.${userId}`]: objectPath,
          [`nftGeneratingAt.${userId}`]: FieldValue.delete(),
          [`nftGeneratedAt.${userId}`]: Timestamp.now()
        });
      }
    });

    revalidatePath(`/craft/${lobbyId}`);
    return { imageUrl, uniqueCode: clues.uniqueCode };
  } catch (error) {
    await ref.update({ [`nftGeneratingAt.${userId}`]: FieldValue.delete() }).catch(() => undefined);
    throw error;
  }
}

export async function getPublicLobbies() {
  const snapshot = await db.collection("lobbies").where("publishedAt", "!=", null).orderBy("publishedAt", "desc").limit(20).get();
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return { id: doc.id, clueData: serializeFirestoreData(data.publicClueData ?? null), nftImageUrl: data.publicNftImageUrl ?? null };
  }).filter((lobby) => lobby.clueData !== null);
}
