import { KanbanBoard } from "@/components/kanbanBoard";
import Link from "next/link";


export default function KanbanPage() {

    return (
        <div className="flex flex-col w-full h-full bg-kanban p-4 rounded-lg">
            <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h1 className="text-2xl font-bold text-foreground/80">Registro de Alunos</h1>
            </header>
            <KanbanBoard />
        </div>
    );
}
