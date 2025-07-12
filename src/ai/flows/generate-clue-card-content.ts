'use server';
/**
 * @fileOverview Generates the content for a clue card based on a chat transcript.
 *
 * - generateClueCardContent - A function that generates the clue card content.
 * - GenerateClueCardContentInput - The input type for the generateClueCardContent function.
 * - GenerateClueCardContentOutput - The return type for the generateClueCardContent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateClueCardContentInputSchema = z.object({
  transcript: z.array(z.string()).describe('The chat transcript as an array of strings.'),
});
export type GenerateClueCardContentInput = z.infer<typeof GenerateClueCardContentInputSchema>;

const GenerateClueCardContentOutputSchema = z.object({
  uniqueCode: z.string().describe('A unique code for the clue card, e.g., #GH-12345.'),
  tags: z.array(z.string()).describe('3-5 relevant tags summarizing the conversation.'),
  bulletPoints: z.array(z.string()).describe('3-5 concise bullet points summarizing the conversation.'),
});
export type GenerateClueCardContentOutput = z.infer<typeof GenerateClueCardContentOutputSchema>;

export async function generateClueCardContent(input: GenerateClueCardContentInput): Promise<GenerateClueCardContentOutput> {
  return generateClueCardContentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateClueCardContentPrompt',
  input: {schema: GenerateClueCardContentInputSchema},
  output: {schema: GenerateClueCardContentOutputSchema},
  prompt: `You are a perceptive AI assistant. Your task is to analyze a chat transcript between two anonymous strangers and create a "Clue Card" so they might recognize each other later. The clues should be insightful and based on the substance of their conversation—inside jokes, shared interests, unique phrases, or memorable moments.

  Analyze the following transcript and generate:
  1. A unique code starting with #GH- followed by 5 random digits.
  2. 3-5 concise, evocative tags that capture the essence of the chat.
  3. 3-5 bullet points that act as hints or summaries of key conversation points. These should be specific enough to be recognizable but not reveal personal data.

  Transcript:
  {{#each transcript}}
  {{this}}
  {{/each}}

  Focus on the *content* and *vibe* of the chat. Avoid generic summaries. The goal is to create a memento that is true to their unique interaction.

  Output the result in JSON format.
  `,
  config: {
    safetySettings: [
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ]
  }
});

const generateClueCardContentFlow = ai.defineFlow(
  {
    name: 'generateClueCardContentFlow',
    inputSchema: GenerateClueCardContentInputSchema,
    outputSchema: GenerateClueCardContentOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
