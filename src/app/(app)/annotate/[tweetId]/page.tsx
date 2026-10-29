import { notFound } from "next/navigation";
import { AnnotationShell } from "@/components/annotations/annotation-shell";
import { AnnotationEditor } from "@/components/annotations/annotation-editor";

export default async function AnnotationPage({ params }: { params: Promise<{ tweetId: string }> }) {
  const { tweetId } = await params;
  if (!/^[1-9][0-9]{0,19}$/.test(tweetId)) notFound();
  return <AnnotationShell adminOnly compact><AnnotationEditor key={tweetId} tweetId={tweetId} /></AnnotationShell>;
}
