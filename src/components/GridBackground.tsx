/**
 * GridBackground Component
 * Design Philosophy: Techno-Futurism with Grid Systems
 * Creates the signature dot grid pattern that suggests infinite technical space
 */

interface GridBackgroundProps {
  children: React.ReactNode;
}

export default function GridBackground({ children }: GridBackgroundProps) {
  return (
    <div className="min-h-screen w-full bg-background dot-grid-bg">
      {children}
    </div>
  );
}
