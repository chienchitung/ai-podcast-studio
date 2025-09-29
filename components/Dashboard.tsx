import React, { useState } from 'react';
import { useAppContext } from '../contexts/AppContext';
import { Project } from '../types';
import { I18N } from '../constants';

interface DashboardProps {
  onSelectProject: (id: string) => void;
}

const NewProjectModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onCreate: (title: string) => void;
}> = ({ isOpen, onClose, onCreate }) => {
  const [title, setTitle] = useState('');
  const { language } = useAppContext();
  const T = I18N[language];

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim()) {
      onCreate(title.trim());
      setTitle('');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-2xl p-6 md:p-8 w-11/12 max-w-md border dark:border-slate-700" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{T.createProjectTitle}</h2>
        <form onSubmit={handleSubmit}>
          <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">{T.projectName}</label>
          <input
            id="projectName"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
            placeholder={T.untitled}
            autoFocus
          />
          <div className="mt-6 flex justify-end space-x-3">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 dark:bg-slate-600 dark:text-slate-200 dark:hover:bg-slate-500 transition-colors">
              {T.cancel}
            </button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-blue-400 transition-colors">
              {T.create}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ConfirmDeleteModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  projectName: string;
}> = ({ isOpen, onClose, onConfirm, projectName }) => {
  const { language } = useAppContext();
  const T = I18N[language];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-2xl p-6 md:p-8 w-11/12 max-w-md border dark:border-slate-700" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{`${T.delete} "${projectName}"`}</h2>
        <p className="text-gray-600 dark:text-slate-300 mb-6">{T.confirmDelete}</p>
        <div className="flex justify-end space-x-3 mt-6">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 dark:bg-slate-600 dark:text-slate-200 dark:hover:bg-slate-500 transition-colors">
            {T.cancel}
          </button>
          <button type="button" onClick={onConfirm} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors">
            {T.delete}
          </button>
        </div>
      </div>
    </div>
  );
};


export const Dashboard: React.FC<DashboardProps> = ({ onSelectProject }) => {
  const { projects, addProject, deleteProject, language } = useAppContext();
  const T = I18N[language];
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  const handleCreateProject = (title: string) => {
    const newProject = addProject(title);
    onSelectProject(newProject.id);
    setIsModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (projectToDelete) {
        deleteProject(projectToDelete.id);
        setProjectToDelete(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{T.dashboard}</h1>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-blue-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-lg"
        >
          <span className="material-symbols-outlined">add</span>
          {T.newProject}
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-20">
            <p className="text-slate-500 dark:text-slate-400 text-lg">{T.noProjects}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {projects.map((project) => (
            <div
                key={project.id}
                onClick={() => onSelectProject(project.id)}
                className="bg-white dark:bg-slate-800 rounded-lg shadow-md p-6 cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between border dark:border-slate-700 hover:dark:border-blue-500"
            >
                <div>
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white truncate mb-2">{project.title}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{T.lastModified}: {new Date(project.lastModified).toLocaleString()}</p>
                </div>
                <button 
                    onClick={(e) => {
                        e.stopPropagation();
                        setProjectToDelete(project);
                    }} 
                    className="mt-4 self-end p-2 rounded-full bg-red-100 text-red-500 hover:bg-red-200 dark:bg-red-500/20 dark:text-red-400 dark:hover:bg-red-500/30 transition-colors"
                    aria-label={`${T.delete} ${project.title}`}
                >
                    <span className="material-symbols-outlined">delete</span>
                </button>
            </div>
            ))}
        </div>
      )}

      <NewProjectModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onCreate={handleCreateProject} />
      <ConfirmDeleteModal
        isOpen={!!projectToDelete}
        onClose={() => setProjectToDelete(null)}
        onConfirm={handleConfirmDelete}
        projectName={projectToDelete?.title || ''}
      />
    </div>
  );
};