
export function Footer() {
  return (
    <footer className="w-full border-t py-8 bg-secondary/40 dark:bg-background">
      <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 md:flex-row">
        <p className="text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} MétodoAN. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}