'use client'

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/context/auth-provider"
import { useLanguage } from "@/context/language-provider"
import { cn } from "@/lib/utils"
import { Logo } from "../logo"
import { LogOut, Star } from "lucide-react"
import { useActivityLogger } from "@/hooks/use-activity-logger"

export function Header() {
    const { user, loading, isAdmin, logOut } = useAuth();
    const { t, language, setLanguage } = useLanguage();
    const { logClick } = useActivityLogger();
    const pathname = usePathname();

    const navLinks = [
        { href: "/popular", label: t.header.popular, emoji: "🔥" },
        { href: "/last-added", label: t.header.lastAdded, emoji: "🆕" },
        { href: "/random", label: t.header.random, emoji: "🎲" },
        ...(user && !loading && isAdmin ? [{ href: "/annotate", label: t.annotation.title, emoji: "✏️" }] : []),
    ];
    
    const handleNavClick = (label: string) => {
        logClick('navigation_click', undefined, {
            destination: label,
            source: 'header'
        });
    };

    return (
        <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container mx-auto flex h-16 max-w-screen-2xl items-center px-3 md:px-6">
                <Logo inHeader={true} label={t.header.home} />
                
                {/* Mobile navigation with emojis */}
                <nav aria-label={t.header.primaryNavigation} className="ml-2 flex md:hidden items-center space-x-1">
                    {navLinks.map(link => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "text-xl p-2 transition-colors hover:text-primary",
                                pathname === link.href ? "text-primary" : "text-muted-foreground"
                            )}
                            onClick={() => handleNavClick(link.label)}
                            aria-label={link.label}
                            aria-current={pathname === link.href ? "page" : undefined}
                        >
                            {link.emoji}
                        </Link>
                    ))}
                    {user && (
                        <Link
                            href="/favorites"
                            className={cn(
                                "text-xl p-2 transition-colors hover:text-primary",
                                pathname === "/favorites" ? "text-primary" : "text-muted-foreground"
                            )}
                            onClick={() => handleNavClick(t.header.favorites)}
                            aria-label={t.header.favorites}
                            aria-current={pathname === "/favorites" ? "page" : undefined}
                        >
                            ⭐
                        </Link>
                    )}
                </nav>

                {/* Desktop navigation with text */}
                <nav aria-label={t.header.primaryNavigation} className="ml-10 hidden md:flex items-center space-x-6 text-sm font-medium">
                    {navLinks.map(link => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "transition-colors hover:text-primary",
                                pathname === link.href ? "text-primary" : "text-muted-foreground"
                            )}
                            onClick={() => handleNavClick(link.label)}
                            aria-current={pathname === link.href ? "page" : undefined}
                        >
                            {link.label}
                        </Link>
                    ))}
                     {user && (
                        <Link
                            href="/favorites"
                            className={cn(
                                "transition-colors hover:text-primary",
                                pathname === "/favorites" ? "text-primary" : "text-muted-foreground"
                            )}
                            onClick={() => handleNavClick(t.header.favorites)}
                            aria-current={pathname === "/favorites" ? "page" : undefined}
                        >
                            {t.header.favorites}
                        </Link>
                    )}
                </nav>

                <div className="flex flex-1 items-center justify-end space-x-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-xl"
                                aria-label={`${t.header.language}: ${language === 'tr' ? 'Türkçe' : 'English'}`}
                            >
                                {language === 'tr' ? '🇹🇷' : '🇬🇧'}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setLanguage('tr')} className={language === 'tr' ? 'bg-accent' : ''}>
                                🇹🇷 Türkçe
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setLanguage('en')} className={language === 'en' ? 'bg-accent' : ''}>
                                🇬🇧 English
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    
                    {loading ? (
                        <div className="h-8 w-8 rounded-full bg-muted animate-pulse" aria-hidden="true" />
                    ) : user ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="relative h-8 w-8 rounded-full" aria-label={user.nickname ?? t.header.accountNavigation}>
                                    <Avatar className="h-8 w-8">
                                        <AvatarImage src={user.photoURL ?? ''} alt={user.nickname ?? 'User'} />
                                        <AvatarFallback>{user.nickname?.charAt(0).toUpperCase() ?? 'U'}</AvatarFallback>
                                    </Avatar>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-56" align="end" forceMount>
                                <DropdownMenuLabel className="font-normal">
                                    <div className="flex flex-col space-y-1">
                                        <p className="text-sm font-medium leading-none font-headline">{user.nickname}</p>
                                        <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                                    </div>
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                    <Link href="/contributions">{t.annotation.mine}</Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href="/favorites" onClick={() => handleNavClick(t.header.favorites)}><Star className="mr-2 h-4 w-4" /><span>{t.header.favorites}</span></Link>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={logOut}>
                                    <LogOut className="mr-2 h-4 w-4" />
                                    <span>{t.header.logOut}</span>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : (
                        <nav aria-label={t.header.accountNavigation} className="space-x-1 md:space-x-2">
                           <Button asChild variant="ghost" size="sm" className="text-xs md:text-sm h-8 md:h-9 px-2 md:px-4">
                               <Link href="/login" onClick={() => handleNavClick('login')}>{t.header.logIn}</Link>
                           </Button>
                           <Button asChild size="sm" className="text-xs md:text-sm h-8 md:h-9 px-2 md:px-4">
                               <Link href="/signup" onClick={() => handleNavClick('signup')}>{t.header.signUp}</Link>
                           </Button>
                        </nav>
                    )}
                </div>
            </div>
        </header>
    )
}
