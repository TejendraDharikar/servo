import Navbar from "./navbar";
import Footer from "./footer";

/** Navbar + centered main column + footer, used by app pages. */
export function PageShell({ children, width = "max-w-5xl" }: { children: React.ReactNode; width?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-text">
      <div className="print:hidden">
        <Navbar />
      </div>
      <main className={`container mx-auto flex-1 px-4 py-10 sm:px-8 print:p-0 ${width}`}>{children}</main>
      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}

export function CenteredSpinner() {
  return (
    <div className="flex justify-center py-24">
      <span
        className="h-6 w-6 animate-spin rounded-full border-2 border-brand-primary border-t-transparent"
        aria-label="Loading"
      />
    </div>
  );
}
