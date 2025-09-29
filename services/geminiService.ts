
import { GoogleGenAI, Modality } from "@google/genai";
import { Speaker } from "../types";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  // A check to ensure API_KEY is available.
  // In a real app, you might want to show a more user-friendly error.
  console.error("Gemini API key not found. Please set the API_KEY environment variable.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export async function generateScript(topic: string, keywords: string, style: string, language: string): Promise<string> {
  const langInstruction = language === 'zh-tw' ? '請用繁體中文回答' : 'Please respond in English';
  
  const prompt = `
    You are an expert podcast scriptwriter.
    Generate a podcast script based on the following details.
    ${langInstruction}.
    
    - Topic: ${topic}
    - Keywords: ${keywords}
    - Style: ${style}

    The script should be well-structured with the following sections:
    1. **Intro:** A catchy opening, a place for music, and introduction of the topic.
    2. **Segment 1:** The first main discussion point.
    3. **Segment 2:** The second main discussion point (or more if needed).
    4. **Outro:** A summary, a call to action, and a closing music cue.

    For multi-speaker scripts, clearly label speakers (e.g., Speaker 1:, Speaker 2:).
    Please provide the script in plain text, ready to be read.
    Do not include any special formatting like Markdown asterisks for bolding.
    Use markers like "[Intro Music]" or "[Outro Music]" for audio cues.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error generating script with Gemini:", error);
    throw new Error("Failed to generate script.");
  }
}

export type SingleSpeakerConfig = {
    mode: 'single';
    voiceName: string;
};

export type MultiSpeakerConfig = {
    mode: 'multi';
    speakers: Speaker[];
};


export async function generateAudio(text: string, config: SingleSpeakerConfig | MultiSpeakerConfig): Promise<string> {
  let speechConfig;
  let prompt: string;

  if (config.mode === 'multi') {
    speechConfig = {
      multiSpeakerVoiceConfig: {
        speakerVoiceConfigs: config.speakers.map(speaker => ({
          speaker: speaker.name,
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: speaker.voiceId
            }
          }
        }))
      }
    };
    prompt = `TTS the following conversation:\n${text}`;
  } else {
    speechConfig = {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: config.voiceName
        }
      }
    };
    prompt = text;
  }

  const generationConfig = {
      speechConfig: speechConfig,
      responseModalities: [Modality.AUDIO],
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: prompt,
      config: generationConfig,
    });
    
    const audioPart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    const audioContent = audioPart?.inlineData?.data;
    
    if (!audioContent) {
      console.error("Gemini TTS API Error: Response did not contain audio content", response);
      throw new Error("Invalid response from Gemini TTS API.");
    }
    
    return audioContent;

  } catch (error) {
    console.error("Error calling Gemini TTS API:", error);
    if (error instanceof Error) {
        throw new Error(`TTS service failed: ${error.message}`);
    }
    throw new Error('An unknown error occurred while generating audio.');
  }
}