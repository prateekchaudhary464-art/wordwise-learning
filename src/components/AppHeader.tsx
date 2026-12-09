import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const links = [
  { to: "/", label: "Choose Language" },
  { to: "/flashcards", label: "Flashcards" },
  { to: "/chat", label: "Practice Chat" },
  { to: "/progress", label: "My Progress" },
] as const;

export function AppHeader() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/" className="mr-auto font-display text-lg font-bold text-primary">
          Lingo<span className="text-accent-foreground">Mate</span>
        </Link>
        <nav className="flex flex-wrap gap-1">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeOptions={{ exact: true }}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        {user ? (
          <Button variant="ghost" size="sm" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}>
            Sign out
          </Button>
        ) : (
          <Button asChild size="sm" variant="outline"><Link to="/auth">Sign in</Link></Button>
        )}
      </div>
    </header>
  );
}
