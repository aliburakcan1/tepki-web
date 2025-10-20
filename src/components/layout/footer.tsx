export function Footer() {
    return (
        <footer className="w-full mt-auto bg-background/50 border-t">
            <div className="container flex items-center justify-center h-16">
                <p className="text-sm text-muted-foreground">
                    &copy; {new Date().getFullYear()} Xplorer. All rights reserved.
                </p>
            </div>
        </footer>
    )
}
