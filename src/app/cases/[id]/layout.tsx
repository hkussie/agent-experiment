import RegisterGuard from "@/components/register-guard";

export default function CaseDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <RegisterGuard />
    </>
  );
}
