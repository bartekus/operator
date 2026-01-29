/**
 * Header Component
 * Design Philosophy: Techno-Futurism - Clean navigation with Railway branding
 */

import { Button } from '@/components/ui/button';
import { Link } from '@tanstack/react-router';

export default function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 backdrop-blur-sm">
      <div className="container mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/">
          <div className="flex items-center gap-2 text-foreground hover:text-foreground/80 transition-colors cursor-pointer">
            <div className="w-8 h-8 rounded-md bg-gradient-primary flex items-center justify-center text-white font-bold text-lg">
              R
            </div>
            <span className="font-semibold text-lg">Railway</span>
          </div>
        </Link>

        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm">
            Login
          </Button>
        </div>
      </div>
    </header>
  );
}
