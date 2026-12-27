import { Jarvis } from "@/components/store/jarvis";
import { PageHeader } from "@/components/store/panel";
import { ASSISTANT_NAME } from "@/lib/store/config";
import { getJarvisKnowledge } from "@/lib/store/jarvis";

export default async function JarvisPage() {
  const { topics } = await getJarvisKnowledge(Date.now());
  return (
    <>
      <PageHeader title={ASSISTANT_NAME} note="Your personal assistant for the shop" />
      <Jarvis topics={topics} />
    </>
  );
}
