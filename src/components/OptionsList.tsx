/**
 * OptionsList Component
 * Design Philosophy: Techno-Futurism - Icon-first list with hover states
 */

import { ChevronRight, Github, Database, Layers, Container, Code, Archive, Folder } from 'lucide-react';
import { CreationOption } from '@/lib/constants';

interface OptionsListProps {
  options: CreationOption[];
  onSelect: (option: CreationOption) => void;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  github: Github,
  database: Database,
  layers: Layers,
  container: Container,
  code: Code,
  archive: Archive,
  folder: Folder,
};

export default function OptionsList({ options, onSelect }: OptionsListProps) {
  return (
    <div className="space-y-1">
      {options.map((option) => {
        const Icon = iconMap[option.icon] || Folder;
        
        return (
          <button
            key={option.id}
            onClick={() => onSelect(option)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-card hover:bg-accent text-card-foreground hover:text-accent-foreground transition-colors group"
          >
            <div className="flex items-center gap-3">
              <Icon className="h-5 w-5 text-muted-foreground group-hover:text-accent-foreground" />
              <span className="font-medium">{option.label}</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-accent-foreground" />
          </button>
        );
      })}
    </div>
  );
}
