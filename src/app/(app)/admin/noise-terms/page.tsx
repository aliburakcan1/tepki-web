import { AnnotationShell } from "@/components/annotations/annotation-shell";
import { NoiseTermsPage } from "@/components/annotations/noise-terms";

export default function SearchNoiseTermsPage() {
  return <AnnotationShell adminOnly><NoiseTermsPage /></AnnotationShell>;
}
