
import { getAndGenerateNftArt } from "@/actions/chat-actions";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { notFound } from "next/navigation";
import { GhostIcon } from "@/components/icons";
import { cookies } from "next/headers";

export default async function NftPage({ params }: { params: { lobbyId: string } }) {
    const { lobbyId } = params;
    const cookieStore = cookies();
    const idToken = cookieStore.get('idToken')?.value;

    if (!idToken) {
        return <div className="min-h-screen flex flex-col items-center justify-center text-center p-4 text-destructive">Authentication error. Please try again.</div>
    }

    let nftData;
    try {
        nftData = await getAndGenerateNftArt(idToken, lobbyId);
    } catch (error) {
        console.error(error);
        return <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
            <h1 className="mt-4 text-2xl font-headline text-destructive">Could Not Generate Art</h1>
            <p className="text-white/70">There was an error creating your NFT. The clue card might not exist or an unknown error occurred.</p>
        </div>
    }
    
    if (!nftData?.imageUrl) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center text-center p-4">
                <GhostIcon className="w-24 h-24 animate-pulse text-primary" />
                <h1 className="mt-4 text-4xl font-headline text-white">Conjuring Your Digital Spirit...</h1>
                <p className="text-white/70">Please wait while our AI generates your unique art piece.</p>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-2xl aspect-square rounded-2xl shadow-2xl shadow-purple-900/50 overflow-hidden border-2 border-primary/50">
                <Image 
                    src={nftData.imageUrl}
                    alt={`NFT Art for ${nftData.uniqueCode}`}
                    width={1024}
                    height={1024}
                    className="w-full h-full object-cover"
                />
            </div>
            <div className="mt-6 text-center">
                <p className="font-code text-secondary text-xl tracking-widest">{nftData.uniqueCode}</p>
                <h2 className="text-3xl font-headline text-white mt-2">Your Digital Echo</h2>
            </div>
             <div className="mt-8 flex gap-4">
                <Button className="bg-gradient-to-r from-primary to-secondary text-white rounded-full shadow-lg">Share Your Art</Button>
                <a href={nftData.imageUrl} download={`ghost-n-seek-art-${nftData.uniqueCode}.png`}>
                    <Button variant="outline" className="rounded-full bg-transparent text-white border-white/50 hover:bg-white/10 hover:text-white">Download</Button>
                </a>
            </div>
        </div>
    );
}

