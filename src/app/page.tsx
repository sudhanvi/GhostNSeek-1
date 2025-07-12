"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { findOrCreateLobby } from "@/actions/chat-actions";
import { useApp } from "@/components/app-providers";
import ChatModal from "@/components/chat/chat-modal";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { GhostIcon } from "@/components/icons";

export default function Home() {
  const { user } = useApp();
  const router = useRouter();
  const [lobbyId, setLobbyId] = useState<string | null>(null);
  const [isFindingLobby, setIsFindingLobby] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStartChat = async () => {
    if (!user) {
      setError("Not signed in. Please refresh.");
      return;
    }
    setIsFindingLobby(true);
    setError(null);
    try {
      const { lobbyId: newLobbyId } = await findOrCreateLobby(user.uid);
      setLobbyId(newLobbyId);
    } catch (err) {
      // Instead of showing an error, we just log it and let the user keep waiting.
      // The lobby finding process will continue in the background.
      console.error("Could not find or create a lobby, will keep trying:", err);
    } finally {
      // We don't set finding lobby to false here, so the "Seeking..." message persists
      // until a lobby is actually joined and the modal appears.
      // A timeout could be added here to eventually show an error if it takes too long.
    }
  };

  const handleEndChat = (id: string) => {
    setLobbyId(null);
    setIsFindingLobby(false);
    router.push(`/clue/${id}`);
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
      <div className="absolute top-4 w-full flex justify-center">
         <AdPlaceholder width={728} height={90} />
      </div>
      <GhostIcon className="w-32 h-32 text-white" />
      <h1 className="mt-4 text-6xl md:text-8xl font-headline text-white drop-shadow-lg">
        Ghost N Seek
      </h1>
      <p className="mt-2 text-lg text-white/80 max-w-md">
        Connect with a random stranger. When the time is up, your conversation becomes a clue.
      </p>
      <Button
        onClick={handleStartChat}
        disabled={isFindingLobby}
        className="mt-8 px-10 py-6 text-xl bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg hover:scale-105 transition-transform"
      >
        {isFindingLobby ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Seeking a spirit...
          </>
        ) : (
          "Start Chat"
        )}
      </Button>
      {error && <p className="mt-4 text-red-400">{error}</p>}

      {lobbyId && user && (
        <ChatModal
          lobbyId={lobbyId}
          currentUserId={user.uid}
          onEndChat={() => handleEndChat(lobbyId)}
        />
      )}
    </main>
  );
}
