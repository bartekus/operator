/**
 * CreationModal Component
 * Design Philosophy: Techno-Futurism - Floating modal with backdrop blur
 */

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface CreationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export default function CreationModal({ open, onOpenChange, children, className = '' }: CreationModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-2xl bg-card border-border ${className}`}>
        <VisuallyHidden>
          <DialogTitle>Create New Project</DialogTitle>
        </VisuallyHidden>
        {children}
      </DialogContent>
    </Dialog>
  );
}
