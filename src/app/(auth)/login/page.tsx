'use client';

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/auth-provider";
import { useLanguage } from "@/context/language-provider";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function LoginPage() {
    const { logIn, signInWithGoogle } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(false);

    const formSchema = z.object({
        email: z.string().email({ message: t.login.invalidEmail }),
        password: z.string().min(6, { message: t.login.passwordMin }),
    });

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            email: "",
            password: "",
        },
    });

    async function onSubmit(values: z.infer<typeof formSchema>) {
        setIsLoading(true);
        try {
            await logIn(values.email, values.password);
            router.push('/');
        } catch (error) {
            toast({
                title: t.login.loginFailed,
                description: t.login.loginFailedDesc,
                variant: "destructive"
            })
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }

    async function handleGoogleSignIn() {
        setIsLoading(true);
        try {
            await signInWithGoogle();
            router.push('/');
        } catch (error) {
             toast({
                title: t.login.loginFailed,
                description: t.login.googleSignInFailed,
                variant: "destructive"
            })
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Card className="w-full max-w-sm">
            <CardHeader>
                <CardTitle className="text-2xl font-headline">{t.login.title}</CardTitle>
                <CardDescription>{t.login.subtitle}</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t.login.email}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t.login.emailPlaceholder} {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t.login.password}</FormLabel>
                                    <FormControl>
                                        <Input type="password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={isLoading}>
                            {isLoading ? t.login.loggingIn : t.login.loginButton}
                        </Button>
                    </form>
                </Form>
                <div className="mt-4 text-center text-sm">
                    {t.login.noAccount}{' '}
                    <Link href="/signup" className="underline text-primary hover:text-primary/80">
                        {t.login.signUpLink}
                    </Link>
                </div>
                 <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">{t.login.orContinue}</span>
                  </div>
                </div>
                <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={isLoading}>
                    {t.login.signInWithGoogle}
                </Button>
            </CardContent>
        </Card>
    );
}
