import Link from "next/link";
 
export default function NotFound() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-slate-50 text-slate-900">
      <h2 className="text-2xl font-semibold">Page Not Found</h2>
      <p className="text-slate-500">Could not find requested resource</p>
      <Link href="/dashboard" className="text-blue-600 hover:underline">
        Return to Dashboard
      </Link>
    </div>
  );
}

