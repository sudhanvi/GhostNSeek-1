
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { findOrCreateLobby } from "@/actions/chat-actions";
import { useApp } from "@/components/app-providers";
import ChatModal from "@/components/chat/chat-modal";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { GhostIcon } from "@/components/icons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/firebase";

export default function Home() {
  const { user, loading: appLoading } = useApp();
  const router = useRouter();
  const [lobbyId, setLobbyId] = useState<string | null>(null);
  const [isFindingLobby, setIsFindingLobby] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStartChat = async () => {
    if (!user || !auth.currentUser) {
      setError("Not signed in. Please refresh.");
      return;
    }
    setIsFindingLobby(true);
    setError(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const { lobbyId: newLobbyId } = await findOrCreateLobby(idToken);
      setLobbyId(newLobbyId);
    } catch (err) {
      console.error("Could not find or create a lobby, will keep trying:", err);
      // We no longer show the error to the user to create a "queue" feeling.
      // The button remains in a "seeking" state.
    } 
  };

  const handleEndChat = (id: string) => {
    setLobbyId(null);
    setIsFindingLobby(false);
    router.push(`/clue/${id}`);
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
      <div className="absolute top-4 w-full px-4 flex justify-center">
         <AdPlaceholder width={728} height={90} className="hidden md:block"/>
         <AdPlaceholder width={320} height={50} className="md:hidden"/>
      </div>
      
      <div className="flex-grow flex flex-col items-center justify-center">
        <GhostIcon className="w-32 h-32 text-white" />
        <h1 className="mt-4 text-6xl md:text-8xl font-headline text-white drop-shadow-lg">
          Ghost N Seek
        </h1>
        <p className="mt-2 text-lg text-white/80 max-w-md">
          Connect with a random stranger. When the time is up, your conversation becomes a clue.
        </p>
        <Button
          onClick={handleStartChat}
          disabled={isFindingLobby || appLoading}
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
      </div>


      <Card className="mt-12 bg-black/30 border-purple-500/30 max-w-2xl text-left w-full">
          <CardHeader>
              <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><ShieldCheck /> The Rules</CardTitle>
          </CardHeader>
          <CardContent className="text-white/80 space-y-2">
              <p>1. <span className="font-bold">Stay Anonymous:</span> Do not share personal information like names, social media, or contact details.</p>
              <p>2. <span className="font-bold">Be Respectful:</span> No profanity, hate speech, or harassment. Our AI moderation is active.</p>
              <p>3. <span className="font-bold">Find the Clues:</span> Pay attention to the conversation. The Clue Card at the end is your key to reconnecting.</p>
          </CardContent>
      </Card>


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
