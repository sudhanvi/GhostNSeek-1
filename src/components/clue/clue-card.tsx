
"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, ImageIcon } from "lucide-react";
import { GhostIcon } from "../icons";
import type { ClueCardData } from "@/actions/chat-actions";
import React from 'react';


type ClueCardProps = Partial<ClueCardData> & { isPlaceholder?: boolean, isForHall?: boolean };

export const ClueCard = React.forwardRef<HTMLDivElement, ClueCardProps>(
  (props, ref) => {
    const { uniqueCode, tags, bulletPoints, generatedAt, isPlaceholder, isForHall = false } = props;
    const formattedDate = generatedAt ? new Date(generatedAt).toLocaleString() : '';
    
    const cardAspectRatio = isForHall ? "aspect-[2/3] sm:aspect-auto" : "aspect-[2/3]";


    if (isPlaceholder) {
        return (
            <div className={`w-full max-w-lg p-2 ${cardAspectRatio}`}>
                <Card className="w-full h-full flex flex-col bg-black/50 border-2 border-dashed border-primary/30 text-white rounded-3xl shadow-lg items-center justify-center">
                    <ImageIcon className="w-24 h-24 text-primary/50" />
                    <p className="mt-4 text-white/50">Your memento will appear here.</p>
                </Card>
            </div>
        )
    }

    return (
      <div ref={ref} className={`w-full max-w-lg drop-shadow-2xl ${isForHall ? 'p-0' : 'p-2'} ${cardAspectRatio}`}>
        <Card 
          className="w-full h-full flex flex-col bg-cover bg-center text-white rounded-3xl shadow-2xl shadow-purple-900/50"
          style={{backgroundImage: 'url(/assets/ghost-pattern.png)', backgroundBlendMode: 'overlay', backgroundColor: 'rgba(26, 0, 46, 0.7)'}}
          data-ai-hint="spooky gradient"
        >
          <div className={`w-full h-full flex flex-col bg-black/60 backdrop-blur-md ${isForHall ? 'rounded-t-lg' : 'rounded-3xl'} p-4 md:p-6 relative overflow-hidden`}>
             <div className="absolute -top-1/4 -right-1/4 w-1/2 h-1/2 bg-primary/30 rounded-full blur-3xl animate-pulse"></div>
             <div className="absolute -bottom-1/4 -left-1/4 w-1/2 h-1/2 bg-secondary/30 rounded-full blur-3xl animate-pulse animation-delay-400"></div>

            <CardHeader className="p-2">
              <div className="flex items-center justify-between text-primary">
                  <div className="flex items-center gap-2">
                      <GhostIcon className="w-8 h-8"/>
                      <span className="font-headline text-2xl tracking-wider">Ghost n Seek</span>
                  </div>
              </div>
              <CardTitle className="font-code text-lg text-secondary pt-1 tracking-widest">{uniqueCode}</CardTitle>
            </CardHeader>

            <CardContent className="flex-grow space-y-3 p-2 z-10">
              <div className="flex flex-wrap gap-1">
                {tags?.map((tag, index) => (
                  <Badge key={index} className="bg-primary/80 border-primary text-white font-headline text-base px-3 py-0.5 tracking-wide shadow-md">
                    {tag}
                  </Badge>
                ))}
              </div>
              <p className="text-white/80 text-sm">Can you find this person?</p>
              <ul className="space-y-2 font-body">
                {bulletPoints?.map((point, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <Check className="w-4 h-4 mt-1 text-secondary flex-shrink-0" />
                    <span className="text-sm">{point}</span>
                  </li>
                ))}
              </ul>
            </CardContent>

            <CardFooter className="text-xs text-white/50 justify-self-end z-10 p-2">
              {formattedDate && `Generated: ${formattedDate}`}
            </CardFooter>
            <div className={`absolute inset-0 ${isForHall ? 'rounded-t-lg' : 'rounded-3xl'} border border-white/10 pointer-events-none vignette`}></div>
          </div>
          <style jsx>{`
              .vignette {
                  box-shadow: inset 0 0 80px 40px rgba(0,0,0,0.7);
              }
              .animation-delay-400 {
                  animation-delay: 400ms;
              }
          `}</style>
        </Card>
      </div>
    );
  }
);
ClueCard.displayName = "ClueCard";
