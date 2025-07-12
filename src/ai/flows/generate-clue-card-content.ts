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
  prompt: `You are an AI assistant designed to analyze chat transcripts and generate content for clue cards.

  Analyze the following chat transcript and generate a unique code, 3-5 relevant tags, and 3-5 concise bullet points that summarize the conversation.

  Transcript:
  {{#each transcript}}
  {{this}}
  {{/each}}

  Make sure that the unique code starts with #GH- and is followed by 5 random digits.
  The tags should be relevant to the conversation and be short and concise.
  The bullet points should be concise and accurately summarize the key points of the conversation.

  Output the result in JSON format.
  `,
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
