
export enum Theme {
  LIGHT = 'light',
  DARK = 'dark',
}

export enum Language {
  EN = 'en',
  ZH_TW = 'zh-tw',
}

export interface Speaker {
  id: string;
  name: string;
  voiceId: string;
}

export interface ScriptLine {
  id: string;
  speakerId: string;
  text: string;
}

export interface Project {
  id: string;
  title: string;
  script: string; // Used for single-speaker mode
  topic: string;
  keywords: string;
  style: string;
  lastModified: number;
  audioUrl?: string;
  voiceId?: string; // Used for single-speaker mode
  mode: 'single' | 'multi';
  speakers: Speaker[];
  scriptLines: ScriptLine[];
  introMusicUrl?: string;
  outroMusicUrl?: string;
}

export type AppContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  language: Language;
  setLanguage: (language: Language) => void;
  projects: Project[];
  addProject: (title: string) => Project;
  updateProject: (project: Project) => void;
  deleteProject: (id: string) => void;
  getProject: (id: string) => Project | undefined;
};