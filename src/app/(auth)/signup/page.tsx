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
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useHydrated } from "@/hooks/use-hydrated";
import { authFailure, track } from "@/lib/analytics";
import { authDestination, AuthReturnLink } from "../return-link";

export default function SignupPage() {
    const { signUp } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(false);
    // Block native (pre-hydration) submits, which would put credentials in the URL
    const hydrated = useHydrated();

    const formSchema = z.object({
        nickname: z.string().min(2, { message: t.signup.nicknameMin }),
        email: z.string().email({ message: t.signup.invalidEmail }),
        password: z.string().min(6, { message: t.signup.passwordMin }),
    });

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            nickname: "",
            email: "",
            password: "",
        },
    });

    async function onSubmit(values: z.infer<typeof formSchema>) {
        setIsLoading(true);
        try {
            track('auth_submit', { props: { form: 'signup', method: 'email' } });
            await signUp(values.email, values.password, values.nickname);
            router.push(authDestination());
        } catch (error) {
             track('auth_failed', { props: { form: 'signup', method: 'email', code: authFailure(error) } });
             toast({
                title: t.signup.signupFailed,
                description: t.signup.signupFailedDesc,
                variant: "destructive"
            })
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Card className="w-full max-w-sm">
            <CardHeader>
                <CardTitle className="text-2xl font-headline">{t.signup.title}</CardTitle>
                <CardDescription>{t.signup.subtitle}</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="nickname"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t.signup.nickname}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t.signup.nicknamePlaceholder} {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t.signup.email}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t.signup.emailPlaceholder} {...field} />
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
                                    <FormLabel>{t.signup.password}</FormLabel>
                                    <FormControl>
                                        <Input type="password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={isLoading || !hydrated}>
                            {isLoading ? t.signup.creatingAccount : t.signup.createAccountButton}
                        </Button>
                    </form>
                </Form>
                <div className="mt-4 text-center text-sm">
                    {t.signup.haveAccount}{' '}
                    <AuthReturnLink href="/login">
                        {t.signup.loginLink}
                    </AuthReturnLink>
                </div>
            </CardContent>
        </Card>
    );
}
