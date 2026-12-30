/** Link to a page in the ERP, or plain text when ERP_URL is not set. */
export function ErpLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const base = process.env.ERP_URL?.replace(/\/$/, "");
  if (!base) return <span className={className?.replace("hover:underline", "")}>{children}</span>;
  return (
    <a href={base + href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
