
"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { getClueCardData, ClueCardData } from "@/actions/chat-actions";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Sparkles, Paintbrush, Heart, Share2, Download, ArrowRight } from "lucide-react";
import { ClueCard } from "@/components/clue/clue-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { PaymentButton } from "@/components/payment-button";
import Link from "next/link";
import { toPng } from 'html-to-image';


export default function CraftClueCardPage() {
    const params = useParams();
    const lobbyId = params.lobbyId as string;
    const { toast } = useToast();

    const [isLoading, setIsLoading] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    const [clueData, setClueData] = useState<{ p1Clues: ClueCardData, p2Clues: ClueCardData } | null>(null);
    const [error, setError] = useState<string | null>(null);

    const theirCardRef = useRef<HTMLDivElement>(null);

    const handleGenerateClues = async () => {
        if (!auth.currentUser) {
            toast({ variant: "destructive", title: "Error", description: "You must be signed in to generate clues." });
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const idToken = await auth.currentUser.getIdToken();
            const data = await getClueCardData(idToken, lobbyId);
            if (data) {
                setClueData(data);
                toast({ title: "Success!", description: "Your clue cards have been generated." });
            } else {
                throw new Error("Failed to get clue data.");
            }
        } catch (err) {
            console.error(err);
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            setError(errorMessage);
            toast({ variant: "destructive", title: "Generation Failed", description: errorMessage });
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleShare = async () => {
        if (!theirCardRef.current) {
            toast({ variant: "destructive", title: "Error", description: "Card element not found." });
            return;
        }
        setIsSharing(true);

        try {
            const dataUrl = await toPng(theirCardRef.current, { quality: 1.0, pixelRatio: 2 });
            const blob = await (await fetch(dataUrl)).blob();
            const file = new File([blob], `ghost-n-seek-card-${lobbyId}.png`, { type: blob.type });

            if (navigator.share && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Ghost N Seek Clue Card',
                    text: 'Can you find me? Here are your clues!',
                    files: [file],
                });
            } else {
                // Fallback for desktop or browsers that don't support sharing files
                const link = document.createElement('a');
                link.href = dataUrl;
                link.download = `ghost-n-seek-card-${lobbyId}.png`;
                link.click();
            }
        } catch (err) {
            console.error('Failed to share card:', err);
            toast({ variant: "destructive", title: "Sharing Failed", description: "Could not share or download the card." });
        } finally {
            setIsSharing(false);
        }
    };

    const userCard = clueData?.p1Clues.isForParticipant1 ? clueData.p1Clues : clueData?.p2Clues;
    const theirCard = clueData?.p1Clues.isForParticipant1 ? clueData.p2Clues : clueData?.p1Clues;

    return (
        <div className="min-h-screen container mx-auto p-4 md:p-8">
            <header className="text-center mb-8">
                <h1 className="text-5xl md:text-7xl font-headline text-white drop-shadow-lg">Craft Your Clue Card</h1>
                <p className="mt-2 text-lg text-white/80 max-w-2xl mx-auto">Generate clues from your chat to see if you can find each other again!</p>
            </header>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <Card className="bg-black/30 border-purple-500/30">
                        <CardHeader>
                            <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Sparkles /> 1. Generate Your Clues</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <CardDescription>The best way to find your connection? We’ll analyze your chat and generate cards for both of you.</CardDescription>
                            <Button onClick={handleGenerateClues} disabled={isLoading || !!clueData} className="w-full mt-4 bg-primary text-white">
                                {isLoading && <Loader2 className="animate-spin mr-2" />}
                                {clueData ? 'Generated!' : 'Generate Clue Cards'}
                            </Button>
                            {error && <p className="text-destructive text-sm mt-2">{error}</p>}
                            {clueData && <p className="text-green-400 text-sm mt-2">Success! Your cards are ready on the right. You can now share their card.</p>}
                        </CardContent>
                    </Card>

                    <Card className="bg-black/30 border-purple-500/30">
                        <CardHeader>
                            <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Paintbrush /> 2. Go Premium</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                           <PaymentButton context="nft" className="w-full" />
                           <Link href={`/nft/${lobbyId}`} className="block">
                             <Button variant="outline" className="w-full">
                                View Generated Art <ArrowRight className="ml-2 h-4 w-4" />
                             </Button>
                           </Link>
                        </CardContent>
                    </Card>

                    <Card className="bg-black/30 border-purple-500/30">
                        <CardHeader>
                            <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Heart /> 3. Support the Creator</CardTitle>
                        </CardHeader>
                        <CardContent>
                             <CardDescription>If you enjoy this app, consider buying me a coffee. It helps keep the servers running.</CardDescription>
                            <PaymentButton context="support" className="w-full mt-4" />
                        </CardContent>
                    </Card>

                    <AdPlaceholder width={300} height={250} className="mx-auto" />
                </div>

                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                        <h2 className="text-2xl font-headline text-center mb-4 text-white">Their Card <span className="text-base font-body text-white/70">(Share this to find them!)</span></h2>
                        <ClueCard {...theirCard} isPlaceholder={!theirCard} ref={theirCardRef} />
                         {theirCard && (
                            <Button onClick={handleShare} disabled={isSharing} className="w-full mt-4 bg-gradient-to-r from-primary to-secondary text-white">
                                {isSharing ? <Loader2 className="animate-spin mr-2" /> : (navigator.share ? <Share2 /> : <Download />)}
                                {isSharing ? 'Preparing...' : (navigator.share ? 'Share Their Card' : 'Download Their Card')}
                            </Button>
                         )}
                    </div>
                     <div>
                        <h2 className="text-2xl font-headline text-center mb-4 text-white">Your Card <span className="text-base font-body text-white/70">(What they might be looking for)</span></h2>
                        <ClueCard {...userCard} isPlaceholder={!userCard} />
                         {userCard && <Button variant="outline" className="w-full mt-4 bg-transparent border-white/50 text-white/80">View Your Card</Button>}
                    </div>
                </div>
            </div>
            <div className="text-center mt-12">
                 <Link href="/">
                    <Button variant="ghost" className="text-white/70 hover:text-white">Find Another Ghost</Button>
                </Link>
            </div>
        </div>
    );
}
