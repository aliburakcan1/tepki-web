import { AnnotationShell } from "@/components/annotations/annotation-shell";
import { PeopleAliasesPage } from "@/components/annotations/people-aliases";

export default function NameMappingsPage() {
  return <AnnotationShell adminOnly><PeopleAliasesPage /></AnnotationShell>;
}
