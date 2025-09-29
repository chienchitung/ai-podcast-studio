
import React, { createContext, useState, useEffect, useCallback, ReactNode, useContext } from 'react';
import { Theme, Language, Project, AppContextType } from '../types';

const AppContext = createContext<AppContextType | undefined>(undefined);

const PROJECTS_STORAGE_KEY = 'podcast_projects';

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('theme') as Theme;
    return savedTheme || Theme.LIGHT;
  });
  
  const [language, setLanguageState] = useState<Language>(() => {
    const savedLang = localStorage.getItem('language') as Language;
    return savedLang || Language.ZH_TW;
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const savedProjects = localStorage.getItem(PROJECTS_STORAGE_KEY);
      return savedProjects ? JSON.parse(savedProjects) : [];
    } catch (error) {
      console.error('Failed to load projects from localStorage', error);
      return [];
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === Theme.DARK);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    } catch (error) {
      console.error('Failed to save projects to localStorage', error);
    }
  }, [projects]);
  
  const setTheme = (newTheme: Theme) => setThemeState(newTheme);
  const setLanguage = (newLang: Language) => setLanguageState(newLang);

  const addProject = useCallback((title: string): Project => {
    const newProject: Project = {
      id: crypto.randomUUID(),
      title,
      script: '',
      topic: '',
      keywords: '',
      style: '',
      lastModified: Date.now(),
      voiceId: '',
      mode: 'single',
      speakers: [],
      scriptLines: [],
      introMusicUrl: undefined,
      outroMusicUrl: undefined,
    };
    setProjects(prev => [newProject, ...prev]);
    return newProject;
  }, []);

  const updateProject = useCallback((updatedProject: Project) => {
    setProjects(prev => 
      prev.map(p => p.id === updatedProject.id ? { ...updatedProject, lastModified: Date.now() } : p)
    );
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects(prev => prev.filter(p => p.id !== id));
  }, []);

  const getProject = useCallback((id: string) => {
    return projects.find(p => p.id === id);
  }, [projects]);

  return (
    <AppContext.Provider value={{ theme, setTheme, language, setLanguage, projects, addProject, updateProject, deleteProject, getProject }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = (): AppContextType => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
