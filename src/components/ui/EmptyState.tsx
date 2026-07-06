export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 p-8 text-center">
      <p className="text-sm font-medium text-gray-700">{title}</p>
      {description ? <p className="text-sm text-gray-500">{description}</p> : null}
    </div>
  );
}
