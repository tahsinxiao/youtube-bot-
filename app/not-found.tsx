import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <span className="eyebrow">404 / OFF COURSE</span>
      <h1>That route drifted away.</h1>
      <p>Return to your TubeOps workspace and keep the channel moving.</p>
      <Link className="primary-button" href="/">Back to dashboard</Link>
    </main>
  );
}
