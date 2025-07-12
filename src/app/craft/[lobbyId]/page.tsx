
"use client";

import { useRef, useState, useTransition, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { getClueCardData, ClueCardData, getAndGenerateNftArt, getLobbyData } from "@/actions/chat-actions";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Sparkles, Paintbrush, Heart, Share2, Download, Library } from "lucide-react";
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
    const router = useRouter();

    const [isLoadingClues, setIsLoadingClues] = useState(false);
    const [isGeneratingNft, setIsGeneratingNft] = useState(false);
    const [isSharing, setIsSharing] = useState(false);
    
    const [clueData, setClueData] = useState<{ p1Clues: ClueCardData, p2Clues: ClueCardData } | null>(null);
    const [nftImageUrl, setNftImageUrl] = useState<string | null>(null);
    
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const theirCardRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Check lobby data on load to see if NFT already exists
        getLobbyData(lobbyId).then(data => {
            if (data?.nftImageUrl) {
                setNftImageUrl(data.nftImageUrl);
            }
        });
    }, [lobbyId]);

    const handleGenerateClues = async () => {
        if (!auth.currentUser) {
            toast({ variant: "destructive", title: "Error", description: "You must be signed in to generate clues." });
            return;
        }
        setIsLoadingClues(true);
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
            setIsLoadingClues(false);
        }
    };

    const handleGenerateNft = async () => {
        if (!auth.currentUser) {
            toast({ variant: "destructive", title: "Error", description: "You must be signed in." });
            return;
        }
        setIsGeneratingNft(true);
        setError(null);
        try {
            const idToken = await auth.currentUser.getIdToken();
            const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
            if (!bucketName) {
                throw new Error("Storage bucket not configured.");
            }
            const result = await getAndGenerateNftArt(idToken, lobbyId, bucketName);
            setNftImageUrl(result.imageUrl);
            toast({ title: "Art Generated!", description: "Your unique Digital Echo is ready. You can now view it." });
        } catch (err) {
             console.error(err);
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            setError(errorMessage);
            toast({ variant: "destructive", title: "Generation Failed", description: errorMessage });
        } finally {
            setIsGeneratingNft(false);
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
                <h1 className="text-5xl md:text-7xl font-headline text-white drop-shadow-lg">Craft Your Connection</h1>
                <p className="mt-2 text-lg text-white/80 max-w-2xl mx-auto">The conversation is over. Now, the search begins. Generate clues and your unique Digital Echo.</p>
            </header>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-6">
                    <Card className="bg-black/30 border-purple-500/30">
                        <CardHeader>
                            <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Sparkles /> 1. Generate Clues</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <CardDescription>Analyze your chat and generate two clue cards: one for you, and one for them.</CardDescription>
                            <Button onClick={handleGenerateClues} disabled={isLoadingClues || !!clueData} className="w-full mt-4 bg-primary text-white">
                                {isLoadingClues && <Loader2 className="animate-spin mr-2" />}
                                {clueData ? 'Generated!' : 'Generate Clue Cards'}
                            </Button>
                            {error && <p className="text-destructive text-sm mt-2">{error}</p>}
                            {clueData && <p className="text-green-400 text-sm mt-2">Success! Your cards are ready below.</p>}
                        </CardContent>
                    </Card>

                    <Card className="bg-black/30 border-purple-500/30">
                        <CardHeader>
                            <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Paintbrush /> 2. Mint Your Digital Echo</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                           {!nftImageUrl ? (
                                <>
                                <CardDescription>Generate a unique, AI-powered piece of art based on your conversation—this is your claim ticket in the Hall of Echoes.</CardDescription>
                                <Button onClick={handleGenerateNft} disabled={isGeneratingNft || !clueData} className="w-full">
                                    {isGeneratingNft && <Loader2 className="animate-spin mr-2" />}
                                    Generate Your Echo
                                </Button>
                                {!clueData && <p className="text-xs text-muted-foreground mt-1">You must generate clue cards first.</p>}
                                </>
                           ) : (
                                <>
                                <CardDescription>Your art is generated! Pay a small fee to view it and use it to claim your connection in the Hall.</CardDescription>
                                <div className="flex flex-col gap-2">
                                <PaymentButton
                                    context="nft" 
                                    className="w-full"
                                    onPaymentInitiated={() => router.push(`/nft/${lobbyId}`)}
                                />
                                 <Link href={`/nft/${lobbyId}`} className="w-full">
                                    <Button variant="outline" className="w-full">View Generated Art</Button>
                                 </Link>
                                 </div>
                                </>
                           )}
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
                        <h2 className="text-2xl font-headline text-center mb-4 text-white">Their Card <span className="text-base font-body text-white/70">(Post this to be found!)</span></h2>
                        <ClueCard {...theirCard} isPlaceholder={!theirCard} ref={theirCardRef} />
                         {theirCard && (
                            <Button onClick={handleShare} disabled={isSharing} className="w-full mt-4 bg-gradient-to-r from-primary to-secondary text-white">
                                {isSharing ? <Loader2 className="animate-spin mr-2" /> : (navigator.share ? <Share2 /> : <Download />)}
                                {isSharing ? 'Preparing...' : (navigator.share ? 'Share Card' : 'Download Card')}
                            </Button>
                         )}
                    </div>
                     <div>
                        <h2 className="text-2xl font-headline text-center mb-4 text-white">Your Card <span className="text-base font-body text-white/70">(Use this to find them!)</span></h2>
                        <ClueCard {...userCard} isPlaceholder={!userCard} />
                    </div>
                </div>
            </div>
            <div className="text-center mt-12 flex items-center justify-center gap-4">
                 <Link href="/">
                    <Button variant="ghost" className="text-white/70 hover:text-white">Find Another Ghost</Button>
                </Link>
                <Link href="/hall">
                    <Button variant="outline" className="text-white/90 hover:text-white bg-black/20">
                        <Library className="mr-2"/>
                        Go to the Hall of Echoes
                    </Button>
                </Link>
            </div>
        </div>
    );
}

    