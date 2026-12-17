import { motion, AnimatePresence } from "framer-motion";
import { X, Menu } from "lucide-react";
import { useEffect, useRef } from "react";

// Keep the tiny header image independent of browser favicon caching.
const brandIcon = "data:image/png;base64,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";

interface HomeNavProps {
    isScrolled: boolean;
    siteName: string;
    navLinks: { name: string; href: string }[];
    mobileMenuOpen: boolean;
    setMobileMenuOpen: (open: boolean) => void;
}

export default function HomeNav({ isScrolled, siteName, navLinks, mobileMenuOpen, setMobileMenuOpen }: HomeNavProps) {
    const navRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (mobileMenuOpen && navRef.current && !navRef.current.contains(event.target as Node)) {
                setMobileMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [mobileMenuOpen, setMobileMenuOpen]);

    return (
        <nav
            ref={navRef}
            className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${isScrolled ? "bg-white/80 backdrop-blur-md shadow-sm py-4 border-b border-slate-200" : "bg-transparent py-6"
                }`}
        >
            <div className="w-full px-4 md:px-6 flex justify-between items-center relative">
                <div className="flex items-center gap-6">
                    <a href={window.location.pathname} className="relative z-10 flex items-center gap-2 text-2xl">
                        <img src={brandIcon} alt="" width="22" height="22" className="size-[22px] shrink-0" style={{ width: "1.27cap", height: "1.27cap" }} />
                        <span className="font-semibold text-slate-900">
                            {siteName}
                        </span>
                    </a>
                </div>

                {/* Desktop Nav */}
                <div className="hidden md:flex gap-8 z-10 relative">
                    {navLinks.map((link) => (
                        <a
                            key={link.name}
                            href={link.href}
                            className="text-sm font-medium text-slate-600 hover:text-[var(--theme-primary)] transition-colors"
                        >
                            {link.name}
                        </a>
                    ))}
                </div>

                {/* Mobile Menu Button */}
                <button
                    className="md:hidden text-slate-600 hover:text-[var(--theme-primary)] z-10 relative"
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                    {mobileMenuOpen ? <X /> : <Menu />}
                </button>
            </div>

            {/* Mobile Nav */}
            <AnimatePresence>
                {mobileMenuOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="md:hidden bg-white border-b border-slate-200 overflow-hidden shadow-lg"
                    >
                        <div className="flex flex-col gap-4 p-6">
                            {navLinks.map((link) => (
                                <a
                                    key={link.name}
                                    href={link.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="text-lg font-medium text-slate-600 hover:text-[var(--theme-primary)]"
                                >
                                    {link.name}
                                </a>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    );
}
