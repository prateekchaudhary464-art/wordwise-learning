import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function NoSession() {
  return (
    <div className="card-paper p-8 text-center">
      <h2 className="text-2xl font-bold">No practice session yet</h2>
      <p className="mt-2 text-muted-foreground">Choose a language first to start a session.</p>
      <Button asChild className="mt-4"><Link to="/">Choose Language</Link></Button>
    </div>
  );
}
