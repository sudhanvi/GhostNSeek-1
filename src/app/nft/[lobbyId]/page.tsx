import { getLobbyData } from "@/actions/chat-actions";
import Image from "next/image";
import { GhostIcon } from "@/components/icons";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function NftPage({ params }: { params: Promise<{ lobbyId: string }> }) {
  const { lobbyId } = await params;
  const data = await getLobbyData(lobbyId);
  const imageUrl = data?.nftImageUrl;

  if (!imageUrl || !imageUrl.startsWith("https://")) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center text-center p-4">
        <GhostIcon className="w-24 h-24 text-primary" />
        <h1 className="mt-4 text-4xl font-headline text-white">Digital Echo not publicly available</h1>
        <p className="text-white/70 max-w-lg mt-2">Artwork is private unless its owner explicitly publishes it to the Hall of Echoes.</p>
        <Link href="/" className="mt-4"><Button variant="outline">Back home</Button></Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4">
      <p className="text-white/70 mb-4">Published Digital Echo</p>
      <Image src={imageUrl} alt="Published Ghost N Seek digital artwork" width={1024} height={1024} unoptimized className="w-full max-w-2xl aspect-square object-cover rounded-2xl border-2 border-primary/50" />
      <Link href="/hall" className="mt-6"><Button variant="outline">Hall of Echoes</Button></Link>
    </main>
  );
}
