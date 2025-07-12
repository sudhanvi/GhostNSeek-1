
'use server';
import { getClueCardData, ClueCardData } from "@/actions/chat-actions";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { ClueCard } from "@/components/clue/clue-card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentButton } from "@/components/payment-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrainCircuit, Gamepad2, Share2 } from "lucide-react";
import { GhostIcon } from "@/components/icons";
import { Suspense } from "react";
import { cookies } from "next/headers";

async function ClueCardDisplay({ lobbyId }: { lobbyId: string }) {
    let clueData: ClueCardData | null = null;
    const cookieStore = cookies();
    const idToken = cookieStore.get('idToken')?.value;

    if (!idToken) {
        return <div className="text-center p-8 text-destructive">Error: Not authenticated. Please refresh the page.</div>;
    }

    try {
        clueData = await getClueCardData(idToken, lobbyId);
    } catch (error) {
        console.error("Error getting clue card data:", error);
        if (error instanceof Error && (error.message.includes("Authentication") || error.message.includes("not found"))) {
             return <div className="text-center p-8 text-destructive">Error: Not authenticated or invalid lobby. Please start a new chat.</div>;
        }
        // For other errors, we can show a more generic message or a notFound page
        return <div className="text-center p-8 text-destructive">An unexpected error occurred while generating your clue card.</div>;
    }

    if (!clueData) {
        // This case would be hit if getClueCardData returns null without throwing an error
        return <div className="text-center p-8 text-destructive">Could not generate a clue card. The chat might have been empty.</div>;
    }

    return (
        <>
            <ClueCard {...clueData} />
            <div className="mt-8 flex flex-col items-center gap-4 w-full max-w-lg">
                <Button className="w-full bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg">
                  <Share2 className="mr-2" /> Share Your Clue Card
                </Button>
                <Card className="w-full bg-black/30 border-purple-500/30">
                    <CardHeader>
                        <CardTitle className="font-headline text-2xl text-primary flex items-center gap-2">Unlock More</CardTitle>
                        <CardDescription>Enhance your memory of this connection with a unique digital keepsake.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Link href={`/audio/${lobbyId}`}>
                            <PaymentButton context="audio" className="w-full" />
                        </Link>
                        <Link href={`/nft/${lobbyId}`}>
                            <PaymentButton context="nft" className="w-full" />
                        </Link>

                        <div className="relative my-4">
                            <div className="absolute inset-0 flex items-center">
                                <span className="w-full border-t border-white/20" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-background px-2 text-muted-foreground">Coming Soon</span>
                            </div>
                        </div>

                        <Button disabled variant="outline" className="w-full rounded-full border-white/20 text-white/50 cursor-not-allowed">
                            <BrainCircuit className="mr-2" /> Reveal a Match
                        </Button>
                        <Button disabled variant="outline" className="w-full rounded-full border-white/20 text-white/50 cursor-not-allowed">
                            <Gamepad2 className="mr-2" /> Create a Puzzle
                        </Button>

                    </CardContent>
                </Card>

                <div className="text-center mt-4 p-4 rounded-lg bg-black/20 w-full max-w-lg">
                    <p className="text-sm text-white/70 mb-2">Enjoying Ghost N Seek?</p>
                    <PaymentButton context="support" />
                </div>

                <div className="mt-4">
                    <Link href="/">
                        <Button variant="ghost" className="text-white/70 hover:text-white">Find Another Ghost</Button>
                    </Link>
                </div>

            </div>
        </>
    )
}

function LoadingState() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
            <GhostIcon className="w-24 h-24 animate-pulse text-primary" />
            <h1 className="mt-4 text-4xl font-headline text-white">Analyzing Your Chat...</h1>
            <p className="text-white/70">Our AI is crafting your personalized clue card. Please wait.</p>
        </div>
    )
}


export default async function ClueCardPage({ params }: { params: { lobbyId: string } }) {
    const { lobbyId } = params;

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4">
            <div className="absolute top-4 w-full flex justify-center">
                <AdPlaceholder width={728} height={90} className="hidden md:flex" />
                <AdPlaceholder width={320} height={50} className="md:hidden" />
            </div>
            <Suspense fallback={<LoadingState />}>
                <ClueCardDisplay lobbyId={lobbyId} />
            </Suspense>
        </div>
    );
}
