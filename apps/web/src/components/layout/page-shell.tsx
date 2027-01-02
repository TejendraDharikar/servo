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
      <span role="status" aria-label="Loading" className="icon-cube cube-wait" data-size="sm">
        <span className="icon-cube-body">
          {["front", "right", "back", "left", "top", "foot"].map((side) => (
            <span key={side} className={`icon-cube-face icon-cube-${side}`} />
          ))}
        </span>
      </span>
    </div>
  );
}
