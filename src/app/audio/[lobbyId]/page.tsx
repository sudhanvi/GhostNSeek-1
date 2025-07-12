
import { getAndGenerateAudioMemory } from "@/actions/chat-actions";
import { Button } from "@/components/ui/button";
import { notFound } from "next/navigation";
import { GhostIcon } from "@/components/icons";
import { Album } from "lucide-react";
import { cookies } from "next/headers";

export default async function AudioMemoryPage({ params }: { params: { lobbyId: string } }) {
    const { lobbyId } = params;
    const cookieStore = cookies();
    const idToken = cookieStore.get('idToken')?.value;
    
    if (!idToken) {
        // This is a server component, so we can't easily redirect to login.
        // We will show an error message. A better UX would be to handle this state more gracefully.
        return <div className="min-h-screen flex flex-col items-center justify-center text-center p-4 text-destructive">Authentication error. Please try again.</div>
    }

    let audioData;
    try {
        audioData = await getAndGenerateAudioMemory(idToken, lobbyId);
    } catch (error) {
        console.error(error);
        // Handle cases where the lobby doesn't exist or audio generation fails
        return <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
            <h1 className="mt-4 text-2xl font-headline text-destructive">Could Not Generate Audio</h1>
            <p className="text-white/70">There was an error creating your audio memory. The chat may have been empty or an unknown error occurred.</p>
        </div>
    }
    
    if (!audioData?.audioUrl) {
        // This case handles when the AI is still processing.
        // A better implementation would involve polling or a real-time update mechanism.
        // For now, we show a loading state. We can add a meta refresh tag to try again.
        return (
            <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
                <GhostIcon className="w-24 h-24 animate-pulse text-primary" />
                <h1 className="mt-4 text-4xl font-headline text-white">Crafting Your Audio Memory...</h1>
                <p className="text-white/70">Please wait while our AI composes your unique audio keepsake.</p>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-md p-8 rounded-2xl shadow-2xl shadow-purple-900/50 border-2 border-primary/50 bg-black/50 backdrop-blur-lg flex flex-col items-center">
                <Album className="w-20 h-20 text-secondary" />
                <h2 className="text-3xl font-headline text-white mt-4">Your Audio Memory</h2>
                <p className="text-white/70 mb-6">An echo of your conversation.</p>
                <audio controls className="w-full">
                    <source src={audioData.audioUrl} type="audio/wav" />
                    Your browser does not support the audio element.
                </audio>
            </div>
             <div className="mt-8 flex gap-4">
                <Button className="bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg">Share Your Memory</Button>
                <a href={audioData.audioUrl} download={`ghost-n-seek-memory-${lobbyId}.wav`}>
                    <Button variant="outline" className="rounded-full bg-transparent text-white border-white/50 hover:bg-white/10 hover:text-white">Download</Button>
                </a>
            </div>
        </div>
    );
}
