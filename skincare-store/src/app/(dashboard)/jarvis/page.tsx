import { Jarvis } from "@/components/store/jarvis";
import { PageHeader } from "@/components/store/panel";
import { getJarvisKnowledge } from "@/lib/store/jarvis";

export default async function JarvisPage() {
  const { topics } = await getJarvisKnowledge(Date.now());
  return (
    <>
      <PageHeader title="Jarvis" note="Your personal assistant for the shop" />
      <Jarvis topics={topics} />
    </>
  );
}
