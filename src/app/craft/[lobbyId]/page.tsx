"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { getAndGenerateNftArt, getClueCardData, ClueCardData } from "@/actions/chat-actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Sparkles, Paintbrush, Heart, Share2, Download, Library } from "lucide-react";
import { ClueCard } from "@/components/clue/clue-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdPlaceholder } from "@/components/ad-placeholder";
import { Link } from "next/link";
import { toPng } from "html-to-image";
import { PaymentButton } from "@/components/payment-button";

export default function CraftClueCardPage() {
  const { lobbyId } = useParams<{ lobbyId: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoadingClues, setIsLoadingClues] = useState(false);
  const [isGeneratingNft, setIsGeneratingNft] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [clues, setClues] = useState<ClueCardData | null>(null);
  const [nftImageUrl, setNftImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const refreshNft = async () => {
    // Private images are intentionally not exposed by the public lobby lookup.
    // The participant can regenerate their image or obtain it from an authenticated API.
    setNftImageUrl(null);
  };

  useEffect(() => { void refreshNft(); }, [lobbyId]);

  const handleGenerateClues = async () => {
    if (!auth.currentUser) {
      toast({ variant: "destructive", title: "Sign-in required", description: "Please refresh and sign in again." });
      return;
    }
    setIsLoadingClues(true);
    setError(null);
    try {
      const result = await getClueCardData(await auth.currentUser.getIdToken(), lobbyId);
      setClues(result?.userClues ?? null);
      if (!result) throw new Error("No clue card was returned.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to generate your clue card.";
      setError(message);
      toast({ variant: "destructive", title: "Generation failed", description: message });
    } finally {
      setIsLoadingClues(false);
    }
  };

  const handleGenerateArt = async () => {
    if (!auth.currentUser) return;
    setIsGeneratingNft(true);
    setError(null);
    try {
      const result = await getAndGenerateNftArt(await auth.currentUser.getIdToken(), lobbyId);
      setNftImageUrl(result.imageUrl);
      toast({ title: "Digital Echo created", description: "Your artwork is ready." });
      // The NFT route currently uses a public lobby projection; keep this view local until an authenticated
      // image retrieval endpoint is added rather than redirecting to a route that would leak or fail.
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to generate artwork.";
      setError(message);
      toast({ variant: "destructive", title: "Artwork generation failed", description: message });
    } finally {
      setIsGeneratingNft(false);
    }
  };

  const handleShare = async () => {
    if (!cardRef.current) return;
    setIsSharing(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2 });
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], "ghost-n-seek-clue-card.png", { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: "Ghost N Seek clue card", text: "Can you find me?", files: [file] });
      } else {
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = "ghost-n-seek-clue-card.png";
        link.click();
      }
    } catch (err) {
      toast({ variant: "destructive", title: "Share failed", description: err instanceof Error ? err.message : "Unable to export card." });
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <main className="min-h-screen container mx-auto p-4 md:p-8">
      <header className="text-center mb-8">
        <h1 className="text-5xl md:text-7xl font-headline text-white drop-shadow-lg">Craft Your Connection</h1>
        <p className="mt-2 text-lg text-white/80 max-w-2xl mx-auto">Your conversation is over. Here is the clue card generated for you.</p>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="space-y-6">
          <Card className="bg-black/30 border-purple-500/30">
            <CardHeader><CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Sparkles /> Your clue card</CardTitle></CardHeader>
            <CardContent>
              <CardDescription>Only your own clue card is returned to this browser session.</CardDescription>
              <Button onClick={handleGenerateClues} disabled={isLoadingClues || !!clues} className="w-full mt-4">
                {isLoadingClues && <Loader2 className="animate-spin mr-2" />}
                {clues ? "Generated" : "Generate My Clue Card"}
              </Button>
            </CardContent>
          </Card>
          <Card className="bg-black/30 border-purple-500/30">
            <CardHeader><CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Paintbrush /> Digital Echo</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <CardDescription>Generate artwork based on the clues in your own card. Payment verification is not yet enabled, so this feature is currently not paywalled.</CardDescription>
              <Button onClick={handleGenerateArt} disabled={!clues || isGeneratingNft} className="w-full">
                {isGeneratingNft && <Loader2 className="mr-2 animate-spin" />}
                Generate artwork
              </Button>
              {nftImageUrl && <img src={nftImageUrl} alt="Your private Digital Echo" className="w-full rounded-lg" />}
            </CardContent>
          </Card>
          <Card className="bg-black/30 border-purple-500/30">
            <CardHeader><CardTitle className="font-headline text-2xl text-primary flex items-center gap-2"><Heart /> Support the creator</CardTitle></CardHeader>
            <CardContent>
              <CardDescription>Support links are optional contributions and do not unlock paid features.</CardDescription>
              <PaymentButton context="support" className="w-full mt-4" />
            </CardContent>
          </Card>
          <AdPlaceholder width={300} height={250} className="mx-auto" />
        </section>
        <section className="lg:col-span-2 flex flex-col items-center">
          <h2 className="text-2xl font-headline text-center mb-4 text-white">Your clue card</h2>
          <ClueCard {...(clues ?? undefined)} isPlaceholder={!clues} ref={cardRef} />
          {clues && <Button onClick={handleShare} disabled={isSharing} className="w-full max-w-md mt-4">
            {isSharing ? <Loader2 className="animate-spin mr-2" /> : (typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="mr-2" /> : <Download className="mr-2" />)}
            {isSharing ? "Preparing..." : "Share / Download card"}
          </Button>}
          {error && <p role="alert" className="text-destructive mt-4">{error}</p>}
        </section>
      </div>
      <nav className="text-center mt-12 flex items-center justify-center gap-4">
        <Link href="/"><Button variant="ghost">Find another ghost</Button></Link>
        <Link href="/hall"><Button variant="outline"><Library className="mr-2" />Hall of Echoes</Button></Link>
      </nav>
    </main>
  );
}
