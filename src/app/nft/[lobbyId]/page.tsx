
import { getLobbyData } from "@/actions/chat-actions";
import { GhostIcon } from "@/components/icons";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function NftPage({ params }: { params: { lobbyId: string } }) {
    const { lobbyId } = params;
    
    let lobbyData;
    try {
        lobbyData = await getLobbyData(lobbyId);
    } catch (error) {
        console.error(error);
        return <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
            <h1 className="mt-4 text-2xl font-headline text-destructive">Could Not Fetch Lobby Data</h1>
            <p className="text-white/70">There was an error getting your lobby information.</p>
        </div>
    }
    
    const nftData = lobbyData?.nftImageUrl ? {
        imageUrl: lobbyData.nftImageUrl,
        uniqueCode: lobbyData.clueData?.participant1Clues?.uniqueCode || lobbyData.clueData?.participant2Clues?.uniqueCode || `#GH-${lobbyId.substring(0,5)}`
    } : null;


    if (!nftData?.imageUrl) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
                <GhostIcon className="w-24 h-24 animate-pulse text-primary" />
                <h1 className="mt-4 text-4xl font-headline text-white">Digital Echo Not Found</h1>
                <p className="text-white/70">The art for this lobby has not been generated or payment has not been completed.</p>
                <Link href={`/craft/${lobbyId}`} className="mt-4">
                  <Button variant="outline">Back to Crafting</Button>
                </Link>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-2xl aspect-square rounded-2xl shadow-2xl shadow-purple-900/50 overflow-hidden border-2 border-primary/50">
                <Image 
                    src={nftData.imageUrl}
                    alt={`Your Digital Echo. A unique piece of art inspired by your conversation.`}
                    width={1024}
                    height={1024}
                    className="w-full h-full object-cover"
                />
            </div>
            <div className="mt-6 text-center">
                <p className="font-code text-secondary text-xl tracking-widest">A memento of your connection</p>
                <h2 className="text-3xl font-headline text-white mt-2">Your Digital Echo</h2>
            </div>
             <div className="mt-8 flex gap-4">
                <a href={nftData.imageUrl} download={`ghost-n-seek-art-${nftData.uniqueCode}.png`}>
                    <Button className="bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg px-6 py-2">Download</Button>
                </a>
                <Link href={`/craft/${lobbyId}`}>
                  <Button variant="outline" className="rounded-full">Back to Crafting</Button>
                </Link>
            </div>
        </div>
    );
}
