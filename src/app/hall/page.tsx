
import { getPublicLobbies } from "@/actions/chat-actions";
import { ClueCard } from "@/components/clue/clue-card";
import { GhostIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Key } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HallOfEchoesPage() {
    const lobbies = await getPublicLobbies();

    return (
        <div className="min-h-screen container mx-auto p-4 md:p-8">
            <header className="text-center mb-8">
                <h1 className="text-5xl md:text-7xl font-headline text-white drop-shadow-lg">The Hall of Echoes</h1>
                <p className="mt-2 text-lg text-white/80 max-w-2xl mx-auto">
                    A gallery of lost connections. Browse the clues left behind by other ghosts. Do you hold the key to someone's search?
                </p>
            </header>

            {lobbies.length === 0 ? (
                 <div className="flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-primary/30 rounded-xl bg-black/20 min-h-[40vh]">
                    <GhostIcon className="w-24 h-24 text-primary/70" />
                    <h2 className="mt-4 text-3xl font-headline text-white">The Hall is Quiet</h2>
                    <p className="text-white/70 max-w-md mx-auto">No one has left an echo yet. Start a chat and be the first to leave your mark.</p>
                    <Link href="/" className="mt-6">
                        <Button>Find a Ghost</Button>
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {lobbies.map((lobby: any) => (
                       <Card key={lobby.id} className="bg-black/30 border-purple-500/30 overflow-hidden group">
                           <CardContent className="p-0">
                                <ClueCard 
                                    isForHall={true}
                                    {...lobby.clueData} // Only explicitly published, curated public card data
                                />
                           </CardContent>
                           <CardFooter className="p-4 bg-black/50">
                                <Button className="w-full" variant="secondary">
                                    <Key className="mr-2 h-4 w-4" />
                                    Claim this Echo
                                </Button>
                           </CardFooter>
                       </Card>
                    ))}
                </div>
            )}
             <div className="text-center mt-12">
                <Link href="/">
                    <Button variant="ghost" className="text-white/70 hover:text-white">Back to Home</Button>
                </Link>
            </div>
        </div>
    );
}
