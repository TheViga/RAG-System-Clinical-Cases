import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-2xl text-center space-y-6">
        <h1 className="text-4xl font-semibold">Clinical Document Analyzer</h1>
        <p className="text-lg text-gray-600">
          Upload a clinical PDF and ask questions about it. Every answer is grounded in the
          document, with the source section and page cited.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="px-5 py-2.5 rounded-lg border border-gray-300 hover:bg-gray-100"
          >
            Create account
          </Link>
        </div>
      </div>
    </main>
  );
}
