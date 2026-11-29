import { Logo } from "@/components/logo";
import { Footer } from "@/components/layout/footer";

export default function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen flex flex-col bg-background">
            <div className="relative flex flex-1 flex-col items-center justify-center px-4 pb-4 pt-24">
                <div className="absolute top-8">
                    <Logo />
                </div>
                {children}
            </div>
            <Footer />
        </div>
    );
}
