import { MessagesInbox } from "@/components/store/messages-inbox";
import { PageHeader } from "@/components/store/panel";

export default async function MessagesPage() {
  return (
    <>
      <PageHeader title="Messages" note="WhatsApp and Instagram in one place" />
      <MessagesInbox />
    </>
  );
}
