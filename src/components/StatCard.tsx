type Props = {
  label: string;
  value: string;
  testId?: string;
};

export default function StatCard({ label, value, testId }: Props) {
  return (
    <div className="rounded-xl border bg-white p-5" data-testid={testId}>
      <div className="text-3xl font-bold">{value}</div>
      <div className="mt-1 text-sm text-stone-600">{label}</div>
    </div>
  );
}
