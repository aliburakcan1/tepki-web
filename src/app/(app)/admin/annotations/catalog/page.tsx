import { Suspense } from "react";
import { AnnotationShell } from "@/components/annotations/annotation-shell";
import { AnnotationCatalogPage } from "@/components/annotations/annotation-catalog";

export default function AnnotatedVideosPage() {
  return (
    <AnnotationShell adminOnly>
      <Suspense fallback={null}><AnnotationCatalogPage /></Suspense>
    </AnnotationShell>
  );
}
