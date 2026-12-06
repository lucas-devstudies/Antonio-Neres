import { KanbanBoard } from "@/components/kanbanBoard";
import Link from "next/link";

export default function Dashboard() {
  return (
    <div className="flex flex-col w-full h-full bg-kanban p-4 rounded-lg">

      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-foreground/80">
          Registro de Alunos
        </h1>

        <Link
          href="/admin/dashboard"
          className="rounded-lg bg-primary px-4 py-2 text-white font-semibold"
        >
          Dashboard
        </Link>
      </header>

      <KanbanBoard />
    </div>
  );
}