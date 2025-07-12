'use server';
/**
 * @fileOverview Generates an audio memory from a chat transcript.
 *
 * - generateAudioMemory - Creates an audio clip summarizing the conversation.
 * - GenerateAudioMemoryInput - The input type.
 * - GenerateAudioMemoryOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import wav from 'wav';

export const GenerateAudioMemoryInputSchema = z.object({
  transcript: z.array(z.string()).describe('The chat transcript, with each line prefixed by "Speaker1: " or "Speaker2: ".'),
});
export type GenerateAudioMemoryInput = z.infer<typeof GenerateAudioMemoryInputSchema>;

export const GenerateAudioMemoryOutputSchema = z.object({
  audioUrl: z.string().describe("The data URI of the generated WAV audio file."),
});
export type GenerateAudioMemoryOutput = z.infer<typeof GenerateAudioMemoryOutputSchema>;


export async function generateAudioMemory(input: GenerateAudioMemoryInput): Promise<GenerateAudioMemoryOutput> {
  return generateAudioMemoryFlow(input);
}


async function toWav(pcmData: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const writer = new wav.Writer({
      channels: 1,
      sampleRate: 24000,
      bitDepth: 16,
    });

    const buffers: any[] = [];
    writer.on('data', (chunk) => buffers.push(chunk));
    writer.on('end', () => resolve(Buffer.concat(buffers).toString('base64')));
    writer.on('error', reject);
    writer.end(pcmData);
  });
}

const generateAudioMemoryFlow = ai.defineFlow(
  {
    name: 'generateAudioMemoryFlow',
    inputSchema: GenerateAudioMemoryInputSchema,
    outputSchema: GenerateAudioMemoryOutputSchema,
  },
  async ({ transcript }) => {
    
    // 1. Generate a script from the transcript
    const scriptGenerationPrompt = ai.definePrompt({
        name: 'audioMemoryScriptPrompt',
        input: { schema: z.object({ transcript: z.array(z.string()) }) },
        output: { schema: z.object({ script: z.string() }) },
        prompt: `You are an AI scriptwriter. Your task is to analyze the following chat transcript and write a very short, evocative script (4-6 lines total) that captures the essence of the conversation. The script should be for two speakers, "Speaker1" and "Speaker2". Only use the words and phrases from the transcript. The output should be a script formatted for a text-to-speech model, like this:

Speaker1: [A line from the first user]
Speaker2: [A witty or relevant reply from the second user]
Speaker1: [Another interesting line]
Speaker2: [A concluding remark]

Transcript:
{{#each transcript}}
{{this}}
{{/each}}
`,
        config: { temperature: 0.5 }
    });

    const { output: scriptOutput } = await scriptGenerationPrompt({ transcript });
    if (!scriptOutput?.script) {
        throw new Error("Failed to generate a script.");
    }
    const script = scriptOutput.script;

    // 2. Generate audio from the script
    const ttsModel = ai.model('googleai/gemini-2.5-flash-preview-tts');
    const { media } = await ai.generate({
      model: ttsModel,
      prompt: script,
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              { speaker: 'Speaker1', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Algenib' } } },
              { speaker: 'Speaker2', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Achernar' } } },
            ],
          },
        },
      },
    });

    if (!media?.url) {
      throw new Error('TTS generation failed.');
    }
    
    // 3. Convert raw PCM audio data to WAV format
    const pcmBuffer = Buffer.from(media.url.substring(media.url.indexOf(',') + 1), 'base64');
    const wavBase64 = await toWav(pcmBuffer);
    
    return {
        audioUrl: 'data:audio/wav;base64,' + wavBase64
    };
  }
);
